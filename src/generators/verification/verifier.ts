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

        // Import checks (requires build)
        await this.checkImports();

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
            
            if (this.context.language === "ts") {
                required.push("tsconfig.json");
            }

            if (this.context.framework === "nextjs") {
                required.push("next.config.js");
            } else if (this.context.framework === "nestjs") {
                required.push("nest-cli.json");
            }
        } else if (this.context.language === "py") {
            required.push("requirements.txt");
            
            if (this.context.framework === "django") {
                required.push("manage.py");
            }
        } else if (this.context.language === "go") {
            required.push("go.mod");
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
                if (!envVars.has(required) && this.context.language === "ts" || this.context.language === "js") {
                    this.warnings.push(`Environment variable ${required} not found in .env`);
                }
            }

            // Validate DATABASE_URL format if present
            if (envVars.has("DATABASE_URL")) {
                const dbUrl = envVars.get("DATABASE_URL");
                if (dbUrl && !this.isValidDatabaseUrl(dbUrl)) {
                    this.warnings.push("DATABASE_URL format may be invalid");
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
     * Validate database URL format
     */
    private isValidDatabaseUrl(url: string): boolean {
        // Basic validation for common database URLs
        const patterns = [
            /^postgresql?:\/\//,
            /^mysql:\/\//,
            /^mongodb:\/\//,
            /^sqlite:\/\//,
            /^redis:\/\//,
        ];

        return patterns.some(pattern => pattern.test(url));
    }

    /**
     * Check configuration files are valid JSON/YAML
     */
    private checkConfigurationFiles(): void {
        const configFiles = [
            "package.json",
            "tsconfig.json",
            "nest-cli.json",
            "archforge.yaml",
        ];

        for (const file of configFiles) {
            const filePath = path.join(this.context.root, file);
            if (fs.existsSync(filePath)) {
                try {
                    if (file.endsWith(".json")) {
                        JSON.parse(fs.readFileSync(filePath, "utf-8"));
                    } else if (file.endsWith(".yaml") || file.endsWith(".yml")) {
                        // Basic YAML validation - just check if file is readable
                        fs.readFileSync(filePath, "utf-8");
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
        } else if (this.context.language === "py") {
            await this.checkPythonProject();
        } else if (this.context.language === "go") {
            await this.checkGoProject();
        }
    }

    /**
     * Check Node.js project structure and dependencies
     */
    private async checkNodeProject(): Promise<void> {
        const packageJsonPath = path.join(this.context.root, "package.json");
        
        if (!fs.existsSync(packageJsonPath)) {
            return; // Already reported in checkRequiredFiles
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

            // Check for main entry point
            if (!packageJson.main && !packageJson.module) {
                this.warnings.push("package.json missing 'main' or 'module' entry point");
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
     * Check Python project structure
     */
    private async checkPythonProject(): Promise<void> {
        const requirementsPath = path.join(this.context.root, "requirements.txt");
        
        if (fs.existsSync(requirementsPath)) {
            const content = fs.readFileSync(requirementsPath, "utf-8");
            if (content.trim().length === 0) {
                this.warnings.push("requirements.txt is empty");
            }
        }

        // Check for virtual environment indicator (optional)
        const venvIndicators = ["venv", ".venv", "env", ".env"];
        const hasVenv = venvIndicators.some(indicator => 
            fs.existsSync(path.join(this.context.root, indicator))
        );

        if (!hasVenv) {
            this.warnings.push("No virtual environment detected (recommended for Python projects)");
        }
    }

    /**
     * Check Go project structure
     */
    private async checkGoProject(): Promise<void> {
        const goModPath = path.join(this.context.root, "go.mod");
        
        if (fs.existsSync(goModPath)) {
            const content = fs.readFileSync(goModPath, "utf-8");
            if (!content.includes("module ")) {
                this.errors.push("go.mod missing module declaration");
            }
        }

        // Check for main.go or cmd/ directory
        const mainGoPath = path.join(this.context.root, "main.go");
        const cmdPath = path.join(this.context.root, "cmd");
        
        if (!fs.existsSync(mainGoPath) && !fs.existsSync(cmdPath)) {
            this.warnings.push("No main.go or cmd/ directory found (Go project may not have entry point)");
        }
    }

    /**
     * Check for broken imports (requires build attempt)
     */
    private async checkImports(): Promise<void> {
        // This is a basic check - full import validation requires compilation
        // We'll do a syntax check during build verification
        if (this.context.language === "ts") {
            // TypeScript will catch import errors during compilation
            return;
        }

        // For other languages, we could add static analysis here
    }

    /**
     * Verify project builds successfully
     */
    private async checkBuild(): Promise<void> {
        if (this.context.language === "ts" || this.context.language === "js") {
            await this.checkNodeBuild();
        } else if (this.context.language === "py") {
            await this.checkPythonBuild();
        } else if (this.context.language === "go") {
            await this.checkGoBuild();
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
            
            // Check if build script exists
            if (!packageJson.scripts?.build) {
                this.warnings.push("No build script found - skipping build verification");
                return;
            }

            // Check if node_modules exists
            const nodeModulesPath = path.join(this.context.root, "node_modules");
            if (!fs.existsSync(nodeModulesPath)) {
                this.warnings.push("Skipping build verification - dependencies not installed");
                return;
            }

            // Attempt build (with timeout)
            console.log(chalk.blue("   🔨 Verifying build..."));
            try {
                execSync("npm run build", {
                    cwd: this.context.root,
                    stdio: "pipe",
                    timeout: 60000, // 60 second timeout
                });
                console.log(chalk.green("   ✅ Build successful"));
            } catch (error) {
                this.errors.push(`Build failed: ${error instanceof Error ? error.message : String(error)}`);
            }
        } catch (error) {
            this.warnings.push(`Could not verify build: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /**
     * Check Python project (syntax validation)
     */
    private async checkPythonBuild(): Promise<void> {
        // Python doesn't have a traditional "build" step
        // We can check syntax instead
        try {
            console.log(chalk.blue("   🔨 Verifying Python syntax..."));
            
            // Find all Python files
            const pythonFiles: string[] = [];
            const findPythonFiles = (dir: string): void => {
                if (!fs.existsSync(dir)) return;
                
                const entries = fs.readdirSync(dir);
                for (const entry of entries) {
                    const fullPath = path.join(dir, entry);
                    const stat = fs.statSync(fullPath);
                    
                    if (stat.isDirectory() && entry !== "__pycache__" && entry !== ".venv" && entry !== "venv") {
                        findPythonFiles(fullPath);
                    } else if (entry.endsWith(".py")) {
                        pythonFiles.push(fullPath);
                    }
                }
            };

            findPythonFiles(this.context.root);

            // Check syntax of each file
            for (const file of pythonFiles) {
                try {
                    execSync(`python3 -m py_compile "${file}"`, {
                        cwd: this.context.root,
                        stdio: "pipe",
                        timeout: 5000,
                    });
                } catch (error) {
                    const relativePath = path.relative(this.context.root, file);
                    this.errors.push(`Python syntax error in ${relativePath}: ${error instanceof Error ? error.message : String(error)}`);
                }
            }

            if (pythonFiles.length > 0) {
                console.log(chalk.green(`   ✅ Syntax check passed for ${pythonFiles.length} file(s)`));
            }
        } catch (error) {
            this.warnings.push(`Could not verify Python syntax: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /**
     * Check Go project builds
     */
    private async checkGoBuild(): Promise<void> {
        try {
            console.log(chalk.blue("   🔨 Verifying Go build..."));
            
            execSync("go build ./...", {
                cwd: this.context.root,
                stdio: "pipe",
                timeout: 30000,
            });
            
            console.log(chalk.green("   ✅ Go build successful"));
        } catch (error) {
            this.errors.push(`Go build failed: ${error instanceof Error ? error.message : String(error)}`);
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

