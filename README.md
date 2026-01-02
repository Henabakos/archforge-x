# ArchForge X: Policy-Driven Architecture Tool

A configuration-driven architecture engine for generating and enforcing production-grade project structures. ArchForge X moves architecture from "documentation" to "executable policy."

## Why This Exists

Modern software development often suffers from **setup fatigue** and **architecture drift**. ArchForge X solves this by defining your project's structure and rules in a central `architecture-rules.json`. Every project starts with production-ready defaults and stays compliant throughout its lifecycle.

## Key Features

- **Policy-Driven Scaffolding**: Generate project skeletons based on predefined patterns (DDD, Clean, Layered).
- **Architecture Enforcement**: A "lint-like" check validates if the current file structure matches the definitions in `architecture-rules.json`.
- **Zero-Drift Sync**: Re-align or flag deviations in existing projects with `archforge sync`.
- **Version Manifest**: Single source of truth for all dependencies to ensure 100% compatibility with Node LTS.
- **Framework Specialization**: 
  - **NestJS**: Enforced via custom decorators and `nest-cli.json`.
  - **Express**: Enforced via strict directory-loading patterns.

## Supported Patterns

- **DDD (Domain-Driven Design)**: Layers for Domain, Application, Infrastructure, and Interfaces.
- **Clean Architecture**: Concentric layers (Entities, Use Cases, Controllers, Gateways).
- **Standard (Layered)**: Traditional Controller-Service-Repository pattern.

## CLI Commands

### init
Starts an interactive wizard to bootstrap a new project.
```bash
archforge init
```

### sync
Re-aligns the project structure with `architecture-rules.json` and flags deviations.
```bash
archforge sync
```

### validate / check
Validates project structure and dependencies against the defined rules.
```bash
archforge check
```

## Configuration (architecture-rules.json)

The `architecture-rules.json` file is the single source of truth for your project's architecture.

```json
{
  "version": "1.0.0",
  "name": "My Project",
  "metadata": {
    "type": "ddd",
    "language": "ts",
    "framework": "nestjs"
  },
  "layers": [
    {
      "name": "domain",
      "path": "src/domain",
      "canImport": []
    },
    {
      "name": "application",
      "path": "src/application",
      "canImport": ["domain"]
    }
  ],
  "rules": {
    "enforceLayerBoundaries": true
  }
}
```

## Installation

```bash
npm install -g archforge
```

## License
MIT
