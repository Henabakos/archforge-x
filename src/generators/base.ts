import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import yaml from "js-yaml";
import { ArchitectureDefinition, ArchitectureStyle } from "../core/architecture/model";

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

export abstract class BaseGenerator implements ProjectGenerator {
    protected abstract getGeneratorName(): string;

    async generate(arch: ArchitectureDefinition, options: GeneratorOptions): Promise<void> {
        const projectName = options.projectName || arch.project.name || "generated-project";
        const root = path.resolve(projectName);

        console.log(chalk.blueBright(`🚀 Starting ${this.getGeneratorName()} generation for ${projectName}...`));

        if (!fs.existsSync(root)) {
            fs.mkdirpSync(root);
        }

        await this.generateProjectStructure(root, arch, options);
        this.generateArchForgeConfig(root, arch, options);

        // Ensure all layer and custom folders exist
        const config = yaml.load(fs.readFileSync(path.join(root, "archforge.yaml"), "utf8")) as any;
        if (config.layers) {
            for (const layer of Object.values(config.layers) as any[]) {
                this.createDir(root, layer.path);
            }
        }
        if (config.customStructure?.enabled && config.customStructure.folders) {
            for (const folder of config.customStructure.folders) {
                this.createDir(root, folder.path);
            }
        }

        if (options.modules?.includes("docker")) {
            console.log(chalk.blue("   🐳 Generating Docker configuration..."));
            this.generateDocker(root, options);
        }

        if (options.modules?.includes("ci")) {
            console.log(chalk.blue("   👷 Generating CI/CD workflows..."));
            this.generateCI(root, options);
        }

        this.generateProductionDocs(root, arch, options);
        this.ensureNoEmptyFolders(root);

        console.log(chalk.green.bold(`\n✅ ${this.getGeneratorName()} project ${projectName} successfully generated!`));
    }

    protected abstract generateProjectStructure(root: string, arch: ArchitectureDefinition, options: GeneratorOptions): Promise<void>;
    protected abstract generateDocker(root: string, options: GeneratorOptions): void;
    protected abstract generateCI(root: string, options: GeneratorOptions): void;

    protected generateProductionDocs(root: string, arch: ArchitectureDefinition, options: GeneratorOptions) {
        this.writeFile(root, "docs/architecture.md", `
# Architecture Guide

This project follows the **${options.architecture || arch.metadata.type}** architecture style.

## Layers
${arch.layers.map(l => `- **${l.name}**: ${l.description || 'Located at ' + l.path}`).join('\n')}

## Rules
- **Layer Boundaries**: Enforced via \`archforge.yaml\`.
- **Naming**: Services must end with \`Service\`, Repositories with \`Repository\`.
        `);

        this.writeFile(root, "docs/database.md", `
# Database Guide

- **ORM**: ${options.orm || arch.metadata.orm}
- **Database**: ${options.database || arch.metadata.database}

## Setup
1. Ensure Docker is running.
2. Run \`docker-compose up -d\`.
3. Migrations are handled automatically on startup.
        `);

        this.writeFile(root, "docs/caching.md", `
# Caching Guide

This project implements a first-class caching layer.

## Strategies
- **Redis**: Used in production for distributed caching.
- **In-Memory**: Used for local development or as a fallback.

## Usage
Inject the \`ICache\` interface into your services.
        `);

        this.writeFile(root, "docs/rules.md", `
# ArchForge Rules

This project uses \`archforge.yaml\` to enforce architectural standards.

## How to Sync
Run \`npx archforge sync\` to validate the structure.
        `);
    }

    protected ensureNoEmptyFolders(root: string) {
        const scan = (dir: string) => {
            const files = fs.readdirSync(dir);
            if (files.length === 0) {
                this.writeFile(dir, "README.md", `# ${path.basename(dir)}\n\nThis folder is part of the architectural structure.`);
            } else {
                for (const file of files) {
                    const fullPath = path.join(dir, file);
                    if (fs.statSync(fullPath).isDirectory()) {
                        scan(fullPath);
                    }
                }
            }
        };
        scan(path.join(root, "src"));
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
${require('js-yaml').dump(config)}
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

    protected writeFile(root: string, filePath: string, content: string) {
        const fullPath = path.join(root, filePath);
        fs.mkdirpSync(path.dirname(fullPath));
        fs.writeFileSync(fullPath, content.trim());
    }

    protected createDir(root: string, dirPath: string) {
        const fullPath = path.join(root, dirPath);
        fs.mkdirpSync(fullPath);
    }
}
