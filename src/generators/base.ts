/**
 * Base Generator Module
 * 
 * Provides framework-agnostic base functionality for all generators.
 * Handles file operations, configuration generation, and verification.
 */

import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import yaml from "js-yaml";
import { ArchitectureDefinition, ArchitectureStyle } from "../core/architecture/model";
import { createVerifier } from "./verification";
import { generateDockerfile, generateDockerCompose, generateCIWorkflow } from "./templates";

export interface GeneratorOptions {
    mode?: 'standard' | 'professional';
    language?: 'ts' | 'js' | 'py' | 'go';
    framework?: string;
    architecture?: ArchitectureStyle;
    modules?: string[];
    projectName?: string;
    packageManager?: 'npm' | 'yarn' | 'pnpm';
    orm?: string;
    database?: string;
}

export interface ProjectGenerator {
    generate(arch: ArchitectureDefinition, options: GeneratorOptions): Promise<void>;
}

/**
 * Base class for all project generators.
 * 
 * Provides common functionality:
 * - File operations (writeFile, createDir)
 * - Configuration generation (archforge.yaml)
 * - Documentation generation
 * - Docker/CI template generation
 * - Post-generation verification
 * 
 * Subclasses must implement:
 * - generateProjectStructure: Framework-specific project scaffolding
 */
export abstract class BaseGenerator implements ProjectGenerator {
    protected abstract getGeneratorName(): string;

    /**
     * Main generation entry point
     * Orchestrates the entire generation process with verification
     */
    async generate(arch: ArchitectureDefinition, options: GeneratorOptions): Promise<void> {
        const projectName = options.projectName || arch.project.name || "generated-project";
        const root = path.resolve(projectName);

        console.log(chalk.blueBright(`🚀 Starting ${this.getGeneratorName()} generation for ${projectName}...`));

        // Create project root directory
        if (!fs.existsSync(root)) {
            fs.mkdirpSync(root);
        }

        // Step 1: Generate project structure (framework-specific)
        await this.generateProjectStructure(root, arch, options);

        // Step 2: Generate ArchForge configuration
        this.generateArchForgeConfig(root, arch, options);

        // Step 3: Ensure all layer and custom folders exist
        this.ensureArchitectureFolders(root);

        // Step 4: Generate optional modules (Docker, CI)
        if (options.modules?.includes("docker")) {
            console.log(chalk.blue("   🐳 Generating Docker configuration..."));
            this.generateDocker(root, options);
        }

        if (options.modules?.includes("ci")) {
            console.log(chalk.blue("   👷 Generating CI/CD workflows..."));
            this.generateCI(root, options);
        }

        // Step 5: Generate documentation
        this.generateProductionDocs(root, arch, options);

        // Step 6: Post-generation verification (mandatory)
        // Note: Verification errors are warnings for missing dependencies/build
        // but will fail for critical issues like broken config files
        console.log(chalk.blue("\n🔍 Running post-generation verification..."));
        const verifier = createVerifier(root, options);
        const verificationResult = await verifier.verify();

        // Only fail on critical errors (config issues, missing required files)
        // Build failures are warnings since dependencies may not be installed yet
        const criticalErrors = verificationResult.errors.filter(err => 
            !err.toLowerCase().includes("build failed") && 
            !err.toLowerCase().includes("dependencies not installed")
        );

        if (criticalErrors.length > 0) {
            console.error(chalk.red.bold("\n❌ Generation completed with critical errors!"));
            console.error(chalk.red("The project may not be immediately runnable."));
            throw new Error(`Verification failed: ${criticalErrors.join("; ")}`);
        }

        console.log(chalk.green.bold(`\n✅ ${this.getGeneratorName()} project ${projectName} successfully generated and verified!`));
    }

    /**
     * Framework-specific project structure generation
     * Must be implemented by subclasses
     */
    protected abstract generateProjectStructure(root: string, arch: ArchitectureDefinition, options: GeneratorOptions): Promise<void>;

    /**
     * Generate Docker configuration using templates
     */
    protected generateDocker(root: string, options: GeneratorOptions): void {
        const dockerConfig = {
            database: options.database as "postgresql" | "mysql" | "mongodb" | "sqlite" | undefined,
            orm: options.orm,
            port: this.getDefaultPort(options),
            language: options.language || "ts",
            framework: options.framework,
        };

        this.writeFile(root, "Dockerfile", generateDockerfile(dockerConfig));
        this.writeFile(root, "docker-compose.yml", generateDockerCompose(dockerConfig));
    }

    /**
     * Generate CI/CD workflow using templates
     */
    protected generateCI(root: string, options: GeneratorOptions): void {
        const ciConfig = {
            language: options.language || "ts",
            framework: options.framework,
            orm: options.orm,
        };

        const workflowContent = generateCIWorkflow(ciConfig);
        this.writeFile(root, ".github/workflows/ci.yml", workflowContent);
    }

    /**
     * Get default port based on language/framework
     */
    protected getDefaultPort(options: GeneratorOptions): number {
        if (options.language === "py") {
            return options.framework === "django" ? 8000 : 8000;
        } else if (options.language === "go") {
            return 8080;
        }
        return 3000;
    }

    /**
     * Ensure all architecture folders from config exist
     */
    protected ensureArchitectureFolders(root: string): void {
        const configPath = path.join(root, "archforge.yaml");
        if (!fs.existsSync(configPath)) {
            return;
        }

        try {
            const config = yaml.load(fs.readFileSync(configPath, "utf8")) as any;
            
            if (config.layers) {
                for (const layer of Object.values(config.layers) as any[]) {
                    if (layer.path) {
                        this.createDir(root, layer.path);
                    }
                }
            }
            
            if (config.customStructure?.enabled && config.customStructure.folders) {
                for (const folder of config.customStructure.folders) {
                    if (folder.path) {
                        this.createDir(root, folder.path);
                    }
                }
            }
        } catch (error) {
            // Config may not be valid yet, skip folder creation
            console.warn(chalk.yellow("   ⚠️  Could not read archforge.yaml for folder creation"));
        }
    }

    /**
     * Generate production documentation
     */
    protected generateProductionDocs(root: string, arch: ArchitectureDefinition, options: GeneratorOptions): void {
        this.writeFile(root, "docs/architecture.md", `
# Architecture Guide

This project follows the **${options.architecture || arch.metadata.type}** architecture style.

## Layers
${arch.layers.length > 0 
    ? arch.layers.map(l => `- **${l.name}**: ${l.description || 'Located at ' + l.path}`).join('\n')
    : 'No specific layers defined'}

## Rules
- **Layer Boundaries**: Enforced via \`archforge.yaml\`.
- **Naming**: Services must end with \`Service\`, Repositories with \`Repository\`.
        `);

        if (options.orm || options.database) {
            this.writeFile(root, "docs/database.md", `
# Database Guide

- **ORM**: ${options.orm || arch.metadata.orm || "None"}
- **Database**: ${options.database || arch.metadata.database || "None"}

## Setup
1. Ensure Docker is running.
2. Run \`docker-compose up -d\`.
3. Migrations are handled automatically on startup.
        `);
        }

        this.writeFile(root, "docs/rules.md", `
# ArchForge Rules

This project uses \`archforge.yaml\` to enforce architectural standards.

## How to Sync
Run \`npx archforge sync\` to validate the structure.
        `);
    }

    protected generateArchForgeConfig(root: string, arch: ArchitectureDefinition, options: GeneratorOptions) {
        const config = {
            architecture: options.architecture || arch.metadata.type,
            stack: options.framework || arch.metadata.framework,
            orm: options.orm || arch.metadata.orm || "none",
            database: options.database || arch.metadata.database || "none",
            layers: arch.layers.length > 0 ? arch.layers.reduce((acc, layer) => {
                acc[layer.name] = {
                    path: layer.path,
                    canImport: layer.canImport || layer.allowedImports || []
                };
                return acc;
            }, {} as any) : this.getDefaultLayers(options.architecture || "clean"),
            naming: arch.naming || {
                services: "*Service",
                repositories: "*Repository",
                controllers: "*Controller"
            },
            rules: arch.rules || {
                forbidDirectDbAccess: true,
                forbidFrameworkInDomain: true,
                enforceLayerBoundaries: true
            },
            customStructure: arch.customStructure || {
                enabled: true,
                folders: [
                    { path: "src/modules" },
                    { path: "src/shared" }
                ]
            }
        };

        this.writeFile(root, "archforge.yaml", `
# ArchForge X Configuration
# This file is the single source of truth for your project architecture.
${yaml.dump(config)}
        `.trim());
    }

    private getDefaultLayers(arch: string): any {
        if (arch === "clean") {
            return {
                domain: { path: "src/domain", canImport: [] },
                application: { path: "src/application", canImport: ["domain"] },
                infrastructure: { path: "src/infrastructure", canImport: ["application", "domain"] },
                presentation: { path: "src/presentation", canImport: ["application"] }
            };
        }
        // Add other defaults as needed
        return {};
    }

    /**
     * Write file to project root with automatic directory creation
     * 
     * @param root - Project root directory
     * @param filePath - Relative path from root
     * @param content - File content (will be trimmed)
     */
    protected writeFile(root: string, filePath: string, content: string): void {
        const fullPath = path.join(root, filePath);
        fs.mkdirpSync(path.dirname(fullPath));
        fs.writeFileSync(fullPath, content.trim() + "\n");
    }

    /**
     * Create directory structure
     * 
     * @param root - Project root directory
     * @param dirPath - Relative path from root
     */
    protected createDir(root: string, dirPath: string): void {
        const fullPath = path.join(root, dirPath);
        fs.mkdirpSync(fullPath);
    }
}
