# 🛡️ ArchForge X

**Enterprise Architecture Engine** for scaffolding, analyzing, and visualizing software architecture.

ArchForge X helps development teams maintain clean, consistent, and scalable codebases by enforcing architectural boundaries and providing intelligent scaffolding.

## 🚀 Features

- **🏗️ Intelligent Scaffolding**: Generate project structures for TypeScript, JavaScript, Python, and Go using patterns like Clean Architecture, DDD, and Hexagonal Architecture.
- **🔍 Dependency Analysis**: Detect architectural violations and circular dependencies between layers.
- **📊 Visual Graphs**: Generate high-resolution SVG dependency graphs to visualize your architecture.
- **🛡️ Rule Enforcement**: Define custom architectural rules in `archforge.yaml` to ensure your team follows the intended design.
- **✨ Interactive CLI**: A user-friendly wizard to get you started in seconds.

## 📦 Installation

```bash
npm install -g archforge-x
```

## 🛠️ Usage

### 1. Initialize a Project
Create a new architecture configuration file:
```bash
archforge init
```

### 2. Interactive Wizard (Recommended)
Scaffold a new project with a guided setup:
```bash
archforge interactive
```

### 3. Analyze Dependencies
Check your project for architectural violations:
```bash
archforge analyze
```

### 4. Visualize Architecture
Generate an SVG graph of your project's layers:
```bash
archforge visualize -o architecture.svg
```

### 5. Deep Audit
Get intelligent fix suggestions based on architectural principles:
```bash
archforge audit
```

## ⚙️ Configuration (`archforge.yaml`)

Define your layers and dependency rules:

```yaml
version: "1.0"
name: "My Project Architecture"
project:
  name: "my-app"
  root: "."

metadata:
  type: "clean"
  language: "ts"
  framework: "express"

layers:
  - name: "domain"
    path: "src/domain"
    description: "Core business logic"
    forbiddenImports: ["infrastructure", "application"]

  - name: "application"
    path: "src/application"
    allowedImports: ["domain"]

  - name: "infrastructure"
    path: "src/infrastructure"
    allowedImports: ["domain", "application"]
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
