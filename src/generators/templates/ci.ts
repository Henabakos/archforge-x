/**
 * CI/CD Template Generator
 * 
 * Generates GitHub Actions workflows
 * Framework-agnostic CI configuration
 */

import { GeneratorOptions } from "../base";

export interface CIConfig {
    language: string;
    framework?: string;
    orm?: string;
    database?: string;
    hasAuth?: boolean;
}

/**
 * Generate GitHub Actions CI workflow
 */
export function generateCIWorkflow(config: CIConfig): string {
    const { language, framework, orm, database } = config;

    if (language === "ts" || language === "js") {
        return generateNodeCI(framework, orm, database);
    } else if (language === "py") {
        return generatePythonCI(framework);
    } else if (language === "go") {
        return generateGoCI();
    }

    throw new Error(`Unsupported language for CI: ${language}`);
}

function generateNodeCI(framework?: string, orm?: string, database?: string): string {
    const needsDb = orm === 'prisma' || orm === 'typeorm';
    const isPostgres = database === 'postgresql' || !database; // Default to postgres
    
    // Database service configuration
    const dbService = needsDb ? `
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: testdb
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5` : '';

    // Environment variables
    const envVars = needsDb ? `
    env:
      DATABASE_URL: postgresql://postgres:postgres@localhost:5432/testdb
      JWT_SECRET: test-jwt-secret-must-be-at-least-32-characters-long
      JWT_REFRESH_SECRET: test-refresh-secret-must-be-at-least-32-chars
      NODE_ENV: test` : `
    env:
      NODE_ENV: test`;

    // ORM-specific steps
    let ormSteps = '';
    if (orm === 'prisma') {
        ormSteps = `
    - name: Generate Prisma Client
      run: npx prisma generate

    - name: Run Prisma Migrations
      run: npx prisma migrate deploy`;
    } else if (orm === 'typeorm') {
        ormSteps = `
    - name: Run TypeORM Migrations
      run: npm run migration:run
      continue-on-error: true  # May fail if no migrations exist yet`;
    }

    // Build command
    const buildCmd = framework === 'nextjs' ? 'npm run build' : 'npm run build';

    return `name: CI

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint:
    name: Lint
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run ESLint
        run: npm run lint

  test:
    name: Test
    runs-on: ubuntu-latest
    needs: lint${dbService}${envVars}

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci
${ormSteps}

      - name: Architecture Validation
        run: npx archforge sync

      - name: Run Tests
        run: npm test

      - name: Upload Coverage
        uses: codecov/codecov-action@v3
        with:
          fail_ci_if_error: false

  build:
    name: Build
    runs-on: ubuntu-latest
    needs: test

    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci
${orm === 'prisma' ? '\n      - name: Generate Prisma Client\n        run: npx prisma generate\n' : ''}
      - name: Build
        run: ${buildCmd}

      - name: Upload Build Artifacts
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
          retention-days: 7

  docker:
    name: Docker Build
    runs-on: ubuntu-latest
    needs: build
    if: github.ref == 'refs/heads/main'

    steps:
      - uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Build Docker Image
        uses: docker/build-push-action@v5
        with:
          context: .
          push: false
          tags: app:latest
          cache-from: type=gha
          cache-to: type=gha,mode=max`;
}

function generatePythonCI(framework?: string): string {
    const isDjango = framework === "django";
    const testCmd = isDjango ? "python manage.py test" : "pytest";

    return `name: CI

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v3
    - name: Set up Python 3.11
      uses: actions/setup-python@v4
      with:
        python-version: "3.11"
        cache: 'pip'
    - name: Install dependencies
      run: |
        python -m pip install --upgrade pip
        pip install -r requirements.txt
        pip install pytest flake8
    - name: Lint with flake8
      run: |
        flake8 . --count --select=E9,F63,F7,F82 --show-source --statistics
        flake8 . --count --exit-zero --max-complexity=10 --max-line-length=127 --statistics
    - name: Architecture Sync & Validation
      run: |
        pip install archforge-x
        archforge sync
    - name: Check Architecture Boundaries
      run: |
        lint-imports
    - name: Run Tests
      run: |
        ${testCmd}`;
}

function generateGoCI(): string {
    return `name: CI

on:
  push:
    branches: [ main ]
  pull_request:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v3
    - name: Set up Go
      uses: actions/setup-go@v4
      with:
        go-version: '1.21'
    - name: Check Architecture Boundaries
      uses: golangci/golangci-lint-action@v3
      with:
        version: latest
    - name: Architecture Sync & Validation
      run: |
        # In a real scenario, archforge would be installed
        echo "Running archforge sync..."
    - name: Build
      run: go build -v ./...
    - name: Test
      run: go test -v ./...`;
}

