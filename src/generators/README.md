# Generators Module

This module provides framework-agnostic, template-driven project generation with comprehensive post-generation verification.

## Structure

```
generators/
├── base.ts                 # Base generator class with common functionality
├── generator.ts            # Generator registry and orchestration
├── registry.ts             # Generator registration and lookup
├── templates/              # Framework-agnostic template generators
│   ├── docker.ts          # Docker & docker-compose templates
│   ├── ci.ts              # CI/CD workflow templates
│   └── index.ts           # Template exports
├── verification/           # Post-generation verification
│   ├── verifier.ts        # Verification engine
│   └── index.ts           # Verification exports
├── node/                  # Node.js generators
│   ├── express.ts
│   ├── nestjs.ts
│   └── nextjs.ts
├── python/                # Python generators
│   ├── fastapi.ts
│   └── django.ts
└── go/                    # Go generators
    └── gin.ts
```

## Design Principles

### 1. Framework-Agnostic
- Generators are organized by language, not framework
- Common functionality (Docker, CI) is extracted into templates
- BaseGenerator provides shared utilities

### 2. Template-Driven
- Docker and CI configurations use template generators
- Templates are reusable across all generators
- Easy to extend with new templates

### 3. Separation of Concerns
- **BaseGenerator**: File operations, config generation, orchestration
- **Templates**: Framework-agnostic template generation
- **Verification**: Post-generation validation
- **Generators**: Framework-specific project structure

### 4. Post-Generation Verification
All generated projects are verified for:
- ✅ Build success (if dependencies installed)
- ✅ Valid configuration files (JSON/YAML)
- ✅ Required files present
- ✅ Environment variables configured
- ✅ No empty folders (auto-fixed with README)
- ✅ No broken imports (syntax validation)

## Adding a New Generator

1. **Create generator class** extending `BaseGenerator`:
```typescript
export class MyGenerator extends BaseGenerator {
    protected getGeneratorName(): string {
        return "My Framework";
    }

    protected async generateProjectStructure(
        root: string,
        arch: ArchitectureDefinition,
        options: GeneratorOptions
    ): Promise<void> {
        // Framework-specific structure generation
    }
}
```

2. **Register in `generator.ts`**:
```typescript
GeneratorRegistry.register("lang:framework", new MyGenerator());
```

3. **Docker/CI are handled automatically** by BaseGenerator using templates.

## Verification

Verification runs automatically after generation and:
- **Fails fast** on critical errors (broken config, missing required files)
- **Warns** on non-critical issues (missing dependencies, build failures)
- **Auto-fixes** empty folders by adding README files

Critical errors will prevent generation completion. Non-critical warnings are logged but don't block generation.

## Extending Templates

To add new template types:

1. Create template file in `templates/`
2. Export generator function
3. Add to `templates/index.ts`
4. Use in BaseGenerator or specific generators

Example:
```typescript
// templates/my-template.ts
export function generateMyTemplate(config: MyConfig): string {
    return `...template content...`;
}
```

