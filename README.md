# ArchForge X

A configuration-driven architecture engine for generating and enforcing production-grade project structures across multiple languages and frameworks.

## Why This Exists

Modern software development often suffers from two primary issues: **setup fatigue** and **architecture drift**. Developers spend hours configuring boilerplate for logging, caching, and database layers, only for the project's architectural boundaries to erode over time as the team grows.

ArchForge X solves this by moving architecture from "documentation" to "executable configuration." By defining your project's structure and rules in a central `archforge.yaml`, you ensure that every project starts with production-ready defaults and stays compliant throughout its lifecycle.

## Key Features

- **Config-Driven Generation**: Generate entire project skeletons from a single YAML definition.
- **Architecture Enforcement**: Automatically validate naming conventions and import boundaries.
- **Production-Ready Defaults**: Built-in support for structured logging, health checks, and global error handling.
- **Multi-Stack Support**: Consistent patterns across Node.js, Python, and Go.
- **Zero-Drift Sync**: Re-apply architectural rules to existing projects without losing custom logic.

## Supported Capabilities

- **Architectures**: Clean Architecture (DDD), Layered Architecture, MVC.
- **Frameworks**: NestJS, Express, FastAPI, Django, Go Gin, Next.js.
- **ORMs & Databases**: Prisma, SQLAlchemy, GORM, PostgreSQL, MySQL, SQLite, MongoDB.
- **DevOps**: Automated Dockerfile and Docker Compose generation, GitHub Actions CI/CD workflows.

## Installation

Install ArchForge X globally via npm:

```bash
npm install -g archforge
```

## CLI Commands

### init

The `init` command starts an interactive wizard to bootstrap a new project.

```bash
archforge init
```

During initialization, you will select:
- **Architecture Style**: Choose between Clean, Layered, or MVC.
- **Framework**: Select your preferred backend or frontend framework.
- **ORM & Database**: Configure your data persistence layer.
- **Optional Modules**: Add Docker support, CI/CD workflows, Caching (Redis), and more.

### sync

The `sync` command re-applies the architectural rules defined in `archforge.yaml` to your project.

```bash
archforge sync
```

- **What it changes**: Updates configuration files, architecture guardrails (e.g., ESLint rules), and missing infrastructure layers.
- **What it never changes**: Your business logic, use cases, or custom implementation files.

### validate

The `validate` command checks your project against the rules defined in `archforge.yaml`.

```bash
archforge validate
```

- **Validation**: Checks naming conventions, directory structure, and restricted import paths.
- **Usage**: Used locally during development or in CI pipelines to prevent architectural violations.
- **Behavior**: Returns a non-zero exit code on failure, making it ideal for blocking invalid PRs.

### upgrade

The `upgrade` command adds new production-grade features to an existing ArchForge project.

```bash
archforge upgrade
```

- **Purpose**: Safely introduces enhancements like new logging providers or health check endpoints without breaking existing code.

### generate

The `generate` command creates specific architectural components within an existing project.

```bash
archforge generate module user
```

- **Usage**: Use this to quickly add new features, layers, or modules that follow the project's established patterns.
- **Alias**: `create`

### graph

The `graph` command generates a visual representation of your project's architecture.

```bash
archforge graph
```

- **Output**: Generates an `architecture-graph.svg` file showing the relationships and dependencies between your project's layers.
- **Alias**: `visualize`

## Configuration (archforge.yaml)

The `archforge.yaml` file is the single source of truth for your project's architecture. It defines the structure, naming conventions, and enforcement policies.

```yaml
name: my-production-app
architecture: clean
framework: nestjs
orm: prisma
database: postgresql

structure:
  layers:
    - name: domain
      path: src/domain
      canImport: []
    - name: application
      path: src/application
      canImport: [domain]
    - name: infrastructure
      path: src/infrastructure
      canImport: [domain, application]
    - name: presentation
      path: src/presentation
      canImport: [domain, application]

naming:
  controllers: "{name}.controller.ts"
  useCases: "{name}.use-case.ts"
  repositories: "{name}.repository.ts"

enforcement:
  strictImports: true
  namingConvention: pascalCase
```

## Rule Enforcement & Verification

ArchForge X enforces rules through a combination of static analysis and framework-specific configurations:

1. **Local Enforcement**: During `sync`, ArchForge configures tools like ESLint with `import/no-restricted-paths` to provide real-time feedback in your IDE.
2. **CI Verification**: Running `archforge validate` in your CI pipeline ensures that no code violating the architecture is merged.
3. **Fixing Violations**: If a violation is detected (e.g., a Domain entity importing from Infrastructure), the CLI will provide a detailed report pointing to the offending file and rule.

## Running the Project

### Local Development

```bash
# Install dependencies
npm install

# Start in development mode with hot-reload
npm run start:dev
```

### Docker-Based Development

```bash
# Build and start all services (App, Database, Redis)
docker-compose up --build
```

### Environment Variables

ArchForge generates a `.env.example` file. Copy it to `.env` and configure your secrets:
- `PORT`: Server port (default: 3000)
- `DATABASE_URL`: Connection string for your database.
- `REDIS_URL`: Connection string for Redis caching.

## Team & Company Usage

ArchForge X is designed for engineering organizations to:
- **Standardize**: Ensure every microservice or project follows the same structural patterns.
- **Onboard**: New developers can navigate any project instantly because the structure is predictable.
- **Scale**: Enforce best practices across hundreds of repositories without manual code reviews for "folder structure."

## Design Philosophy

- **Enforcement over Documentation**: Rules that aren't enforced will eventually be broken.
- **Production-Ready by Default**: Every project starts with the scaffolding needed for a real-world deployment.
- **Config-Driven Flexibility**: The tool adapts to your team's preferred patterns, not the other way around.

## Contributing & License

ArchForge X is open-source software licensed under the MIT License. Contributions are welcome via GitHub Pull Requests.
