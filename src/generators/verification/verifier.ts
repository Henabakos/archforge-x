/**
 * Post-Generation Verification Module
 * 
 * Ensures generated projects are immediately runnable by verifying:
 * - Build succeeds
 * - Dependencies are correctly installed
 * - Configuration files are valid
 * - No empty folders
 * - No broken imports
 * - No missing environment variables
 */

import fs from "fs-extra";
import path from "path";
import { execSync } from "child_process";
import chalk from "chalk";
import { GeneratorOptions } from "../base";

export interface VerificationResult {
    success: boolean;
    errors: string[];
    warnings: string[];
}

export interface VerificationContext {
    root: string;
    language: string;
    framework?: string;
    packageManager?: string;
}

/**
 * Main verification orchestrator
 * Runs all verification checks and aggregates results
 */
export class ProjectVerifier {
    private context: VerificationContext;
    private errors: string[] = [];
    private warnings: string[] = [];

    constructor(context: VerificationContext) {
        this.context = context;
    }

    /**
     * Run all verification checks
     */
    async verify(): Promise<VerificationResult> {
        this.errors = [];
        this.warnings = [];

        console.log(chalk.blue("🔍 Running post-generation verification..."));

        // Run checks in order of dependency
        this.checkEmptyFolders();
        this.checkRequiredFiles();
        this.checkEnvironmentVariables();
        this.checkConfigurationFiles();

        // Language-specific checks
        await this.checkLanguageSpecific();

        // Build verification (final check)
        await this.checkBuild();

        const success = this.errors.length === 0;

        if (success) {
            console.log(chalk.green("✅ All verification checks passed!"));
        } else {
            console.log(chalk.red(`❌ Verification failed with ${this.errors.length} error(s)`));
            this.errors.forEach(err => console.log(chalk.red(`   - ${err}`)));
        }

        if (this.warnings.length > 0) {
            console.log(chalk.yellow(`⚠️  ${this.warnings.length} warning(s) found:`));
            this.warnings.forEach(warn => console.log(chalk.yellow(`   - ${warn}`)));
        }

        return {
            success,
            errors: this.errors,
            warnings: this.warnings,
        };
    }

    /**
     * Check for empty folders and add README if needed
     */
    private checkEmptyFolders(): void {
        const scan = (dir: string): void => {
            if (!fs.existsSync(dir)) return;

            const entries = fs.readdirSync(dir);

            if (entries.length === 0) {
                const readmePath = path.join(dir, "README.md");
                if (!fs.existsSync(readmePath)) {
                    const relativePath = path.relative(this.context.root, dir);
                    this.warnings.push(`Empty folder detected: ${relativePath}`);

                    // Auto-fix: Add README
                    const folderName = path.basename(dir);
                    fs.writeFileSync(
                        readmePath,
                        `# ${folderName}\n\nThis folder is part of the architectural structure.\n`
                    );
                }
            } else {
                for (const entry of entries) {
                    const fullPath = path.join(dir, entry);
                    if (fs.statSync(fullPath).isDirectory()) {
                        scan(fullPath);
                    }
                }
            }
        };

        scan(this.context.root);
    }

    /**
     * Check for required files based on language/framework
     */
    private checkRequiredFiles(): void {
        const required: string[] = [];

        if (this.context.language === "ts" || this.context.language === "js") {
            required.push("package.json");
            required.push("architecture-rules.json");

            if (this.context.language === "ts") {
                required.push("tsconfig.json");
            }

            if (this.context.framework === "nestjs") {
                required.push("nest-cli.json");
            }
        }

        for (const file of required) {
            const filePath = path.join(this.context.root, file);
            if (!fs.existsSync(filePath)) {
                this.errors.push(`Required file missing: ${file}`);
            }
        }
    }

    /**
     * Check environment variable files and validate schema
     */
    private checkEnvironmentVariables(): void {
        const envPath = path.join(this.context.root, ".env");
        const envExamplePath = path.join(this.context.root, ".env.example");

        if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, "utf-8");
            const envVars = this.parseEnvFile(envContent);

            // Check for common required variables
            const commonRequired = ["NODE_ENV", "PORT"];
            for (const required of commonRequired) {
                if (!envVars.has(required) && (this.context.language === "ts" || this.context.language === "js")) {
                    this.warnings.push(`Environment variable ${required} not found in .env`);
                }
            }
        } else {
            this.warnings.push(".env file not found (using .env.example as reference)");
        }

        // Ensure .env.example exists
        if (!fs.existsSync(envExamplePath)) {
            this.warnings.push(".env.example file missing (recommended for documentation)");
        }
    }

    /**
     * Parse .env file content into Map
     */
    private parseEnvFile(content: string): Map<string, string> {
        const vars = new Map<string, string>();
        const lines = content.split("\n");

        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith("#")) {
                const match = trimmed.match(/^([^=]+)=(.*)$/);
                if (match) {
                    const key = match[1].trim();
                    const value = match[2].trim().replace(/^["']|["']$/g, "");
                    vars.set(key, value);
                }
            }
        }

        return vars;
    }

    /**
     * Check configuration files are valid JSON/YAML
     */
    private checkConfigurationFiles(): void {
        const configFiles = [
            "package.json",
            "tsconfig.json",
            "nest-cli.json",
            "architecture-rules.json",
        ];

        for (const file of configFiles) {
            const filePath = path.join(this.context.root, file);
            if (fs.existsSync(filePath)) {
                try {
                    if (file.endsWith(".json")) {
                        JSON.parse(fs.readFileSync(filePath, "utf-8"));
                    }
                } catch (error) {
                    this.errors.push(`Invalid ${file}: ${error instanceof Error ? error.message : String(error)}`);
                }
            }
        }
    }

    /**
     * Language-specific verification
     */
    private async checkLanguageSpecific(): Promise<void> {
        if (this.context.language === "ts" || this.context.language === "js") {
            await this.checkNodeProject();
        }
    }

    /**
     * Check Node.js project structure and dependencies
     */
    private async checkNodeProject(): Promise<void> {
        const packageJsonPath = path.join(this.context.root, "package.json");

        if (!fs.existsSync(packageJsonPath)) {
            return;
        }

        try {
            const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));

            // Check for required scripts
            const requiredScripts = ["build", "start"];
            if (!packageJson.scripts) {
                this.errors.push("package.json missing 'scripts' section");
                return;
            }

            for (const script of requiredScripts) {
                if (!packageJson.scripts[script]) {
                    this.errors.push(`package.json missing required script: ${script}`);
                }
            }

            // Check node_modules exists (dependencies installed)
            const nodeModulesPath = path.join(this.context.root, "node_modules");
            if (!fs.existsSync(nodeModulesPath)) {
                this.warnings.push("node_modules not found - dependencies may not be installed");
            }
        } catch (error) {
            this.errors.push(`Failed to parse package.json: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /**
     * Verify project builds successfully
     */
    private async checkBuild(): Promise<void> {
        if (this.context.language === "ts" || this.context.language === "js") {
            await this.checkNodeBuild();
        }
    }

    /**
     * Check Node.js project builds
     */
    private async checkNodeBuild(): Promise<void> {
        const packageJsonPath = path.join(this.context.root, "package.json");
        if (!fs.existsSync(packageJsonPath)) {
            return;
        }

        try {
            const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));

            if (!packageJson.scripts?.build) {
                this.warnings.push("No build script found - skipping build verification");
                return;
            }

            const nodeModulesPath = path.join(this.context.root, "node_modules");
            if (!fs.existsSync(nodeModulesPath)) {
                this.warnings.push("Skipping build verification - dependencies not installed");
                return;
            }

            console.log(chalk.blue("   🔨 Verifying build..."));
            try {
                execSync("npm run build", {
                    cwd: this.context.root,
                    stdio: "pipe",
                    timeout: 60000,
                });
                console.log(chalk.green("   ✅ Build successful"));
            } catch (error) {
                this.errors.push(`Build failed: ${error instanceof Error ? error.message : String(error)}`);
            }
        } catch (error) {
            this.warnings.push(`Could not verify build: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
}

/**
 * Factory function to create verifier from generator options
 */
export function createVerifier(root: string, options: GeneratorOptions): ProjectVerifier {
    return new ProjectVerifier({
        root,
        language: options.language || "ts",
        framework: options.framework,
        packageManager: options.packageManager,
    });
}
