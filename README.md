# ArchForge X - Enterprise Architecture Engine

ArchForge X is a CLI tool designed to turn software architecture into executable code. It enables teams to scaffold, validate, audit, and visualize project architecture using a configuration-driven approach.

## Key Features

*   **Policy-Driven Scaffolding**: Generate production-ready projects (Clean Architecture, DDD, Hexagonal) for Node.js (Express, NestJS).
*   **Strict Validation**: Enforce dependency rules between layers (e.g., Domain cannot import Infrastructure).
*   **Automated Audits**: Scan codebase for architectural violations and receive fix suggestions.
*   **Visualization**: Generate SVG dependency graphs to visualize project structure.
*   **Configuration as Code**: Define architecture in `archforge.yaml` or `archforge.json`.

## Installation

```bash
npm install -g archforge-x
```

## Quick Start

### 1. Initialize a Project
Start the interactive wizard to create a new project or generate a config for an existing one.

```bash
archforge init
```

### 2. Define Your Architecture
Create an `archforge.yaml` file to define your layers and rules.

```yaml
version: "1.0"
project:
  name: "my-service"
layers:
  - name: "domain"
    path: "src/domain"
    canImport: []
  - name: "application"
    path: "src/application"
    canImport: ["domain"]
  - name: "infrastructure"
    path: "src/infrastructure"
    canImport: ["domain", "application"]
rules:
  enforceLayerBoundaries: true
```

### 3. Validate Your Code
Check if your code adheres to the defined architecture.

```bash
archforge validate
```

### 4. Visualize Dependencies
Generate a graph of your project's architecture.

```bash
archforge graph --output architecture.svg
```

## Documentation

For a deep dive into defining rules and best practices, check out the [Rules & Validation Guide](docs/RULES_GUIDE.md).

## CLI Commands

| Command | Description |
| :--- | :--- |
| `archforge init` | Interactive wizard to setup a project. |
| `archforge generate` | Scaffold a new project based on the config. |
| `archforge validate` | Check for architectural violations. |
| `archforge audit` | Deep scan with auto-fix suggestions. |
| `archforge graph` | Generate a visual dependency graph (SVG). |
| `archforge sync` | Sync project structure with the config. |

## Supported Frameworks

Currently, ArchForge X specializes in TypeScript backends:
*   Express.js (Clean Architecture / DDD)
*   NestJS (Modular / Hexagonal)

## License

MIT
