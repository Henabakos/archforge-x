# 🛡️ ArchForge X - Rules & Validation Guide

This guide explains how to define architectural rules, enforce boundaries, and validate your project using **ArchForge X**.

## 1. Configuration File (`archforge.yaml`)

The core of your architectural rules lies in the `archforge.yaml` (or `.json`) file. This file defines your layers, allowed dependencies, and naming conventions.

### Basic Structure

```yaml
version: "1.0"
name: "My Project"
project:
  name: "my-awesome-app"
metadata:
  type: "clean" # or "hexagonal", "ddd"
  language: "ts"
layers:
  # Define your layers here
  - name: "domain"
    path: "src/domain"
    canImport: [] # Domain should not depend on anything
  
  - name: "application"
    path: "src/application"
    canImport: ["domain"] # Application can use Domain
  
  - name: "infrastructure"
    path: "src/infrastructure"
    canImport: ["domain", "application"]
    
  - name: "presentation"
    path: "src/presentation"
    canImport: ["application"]

naming:
  services: "*Service"       # e.g., UserService
  repositories: "*Repository" # e.g., UserRepository
  
rules:
  enforceLayerBoundaries: true
```

---

## 2. Defining Rules

### Layer Boundaries
The most important rule is **Dependency Direction**. You define this using the `canImport` property for each layer.

*   **Strict Layering**: A layer can only import from layers explicitly listed in `canImport`.
*   **Forbidden Imports**: Any import not in the allowed list is considered a **violation**.

**Example:**
If `domain` has `canImport: []`, and a file in `src/domain/user.ts` imports `src/application/service.ts`, ArchForge will flag this as a **Critical Error**.

### Naming Conventions
You can enforce naming patterns for specific types of classes or files.

```yaml
naming:
  services: "*Service"
  controllers: "*Controller"
  dtos: "*DTO"
```

*   **Result**: A file named `user-manager.ts` in a service directory might be flagged if it exports a class `UserManager` instead of `UserService`.

---

## 3. Testing & Validating Rules

Once your configuration is set, you can use the ArchForge CLI to test your codebase against these rules.

### A. Validate Architecture
Run the validation command to scan your project for violations.

```bash
# Default config (archforge.yaml)
archforge validate

# Custom config
archforge validate --config custom-rules.yaml
```

**Output Example:**
```text
🔍 Validating Architecture...
❌ Found 1 Architecture Violations:

[FORBIDDEN] domain depends on application
   - src/domain/user.ts imports '../application/user-service'
```

### B. Audit & Fix Suggestions
Use the `audit` command to get intelligent suggestions on how to fix violations.

```bash
archforge audit
```

**Output Example:**
```text
💡 Intelligent Fix Suggestions:
📐 Principle: Strict Layering
   • src/domain/user.ts
     Violation: domain imports application
     Fix: Remove import to 'application'. Move the required logic to 'domain' or use an intermediate 'Shared' kernel.
```

### C. Visualize Dependencies
Sometimes it's easier to see the problem. Generate a graph of your current architecture.

```bash
archforge graph --output architecture.svg
```
This creates an SVG file showing arrows between your layers. Red arrows indicate forbidden dependencies.

---

## 4. Best Practices

1.  **Start Strict**: Define your layers clearly from the beginning. It's harder to fix a "big ball of mud" later.
2.  **CI/CD Integration**: Add `archforge validate` to your CI pipeline (GitHub Actions, GitLab CI) to prevent bad code from being merged.
    ```yaml
    # .github/workflows/ci.yml
    steps:
      - run: npm install
      - run: npx archforge validate
    ```
3.  **Shared Kernel**: If multiple layers need common utilities, create a `shared` or `common` layer that everyone can import, but which imports nothing.

## 5. Troubleshooting

*   **"Violation not detected"**: Ensure your `path` in `archforge.yaml` matches your actual folder structure (relative to the config file).
*   **"Too many false positives"**: Check if you have test files (`.spec.ts`, `.test.ts`) causing issues. Use the `--ignore-tests` flag.
    ```bash
    archforge validate --ignore-tests
    ```
