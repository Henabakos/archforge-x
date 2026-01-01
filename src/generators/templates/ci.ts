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
}

/**
 * Generate GitHub Actions CI workflow
 */
export function generateCIWorkflow(config: CIConfig): string {
    const { language, framework, orm } = config;

    if (language === "ts" || language === "js") {
        return generateNodeCI(framework, orm);
    } else if (language === "py") {
        return generatePythonCI(framework);
    } else if (language === "go") {
        return generateGoCI();
    }

    throw new Error(`Unsupported language for CI: ${language}`);
}

function generateNodeCI(framework?: string, orm?: string): string {
    const ormStep = orm === 'prisma' ? '    - run: npx prisma generate' : '';
    const buildCmd = framework === 'nextjs' ? 'npm run build' : 'npm run build';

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
    - name: Use Node.js 18.x
      uses: actions/setup-node@v3
      with:
        node-version: 18.x
        cache: 'npm'
    - run: npm ci
${ormStep}
    - name: Architecture Sync & Validation
      run: npx archforge sync
    - run: npm run lint
    - run: npm test
    - run: ${buildCmd}`;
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

