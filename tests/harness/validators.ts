/**
 * Validation Utilities for ArchForge X Test Harness
 * 
 * Provides functions to validate generated projects against expected
 * structure, file content, and runtime behavior.
 * 
 * Design Decisions:
 * - Each validator is independent and composable
 * - Validators return detailed error messages for debugging
 * - Async-first design for file system operations
 * - Non-destructive validation (read-only operations)
 */

import fs from "fs-extra";
import path from "path";
import { ConfigurationEntry } from "./matrix";

// ============================================================================
// Types
// ============================================================================

export interface ValidationResult {
    passed: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
    duration: number;
}

export interface ValidationError {
    type: "missing-file" | "missing-dir" | "invalid-content" | "build-error" | "runtime-error";
    message: string;
    file?: string;
    expected?: string;
    actual?: string;
}

export interface ValidationWarning {
    type: "deprecated" | "recommendation" | "performance";
    message: string;
    file?: string;
}

// ============================================================================
// File Structure Validators
// ============================================================================

/**
 * Validate that all required files exist in the generated project
 */
export async function validateRequiredFiles(
    projectPath: string,
    requiredFiles: string[]
): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    for (const file of requiredFiles) {
        const fullPath = path.join(projectPath, file);
        const exists = await fs.pathExists(fullPath);

        if (!exists) {
            errors.push({
                type: "missing-file",
                message: `Required file not found: ${file}`,
                file,
            });
        }
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

/**
 * Validate that all required directories exist
 */
export async function validateRequiredDirs(
    projectPath: string,
    requiredDirs: string[]
): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    for (const dir of requiredDirs) {
        const fullPath = path.join(projectPath, dir);
        const exists = await fs.pathExists(fullPath);

        if (!exists) {
            errors.push({
                type: "missing-dir",
                message: `Required directory not found: ${dir}`,
                file: dir,
            });
        } else {
            const stat = await fs.stat(fullPath);
            if (!stat.isDirectory()) {
                errors.push({
                    type: "missing-dir",
                    message: `Path exists but is not a directory: ${dir}`,
                    file: dir,
                });
            }
        }
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

/**
 * Validate file content matches expected patterns
 */
export async function validateContentPatterns(
    projectPath: string,
    patterns: Record<string, RegExp>
): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    for (const [file, pattern] of Object.entries(patterns)) {
        const fullPath = path.join(projectPath, file);

        try {
            const content = await fs.readFile(fullPath, "utf-8");

            if (!pattern.test(content)) {
                errors.push({
                    type: "invalid-content",
                    message: `File content does not match expected pattern: ${file}`,
                    file,
                    expected: pattern.toString(),
                });
            }
        } catch (err) {
            errors.push({
                type: "missing-file",
                message: `Cannot read file for content validation: ${file}`,
                file,
            });
        }
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

// ============================================================================
// Package.json Validators
// ============================================================================

/**
 * Validate package.json structure and scripts
 */
export async function validatePackageJson(
    projectPath: string,
    config: ConfigurationEntry
): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const pkgPath = path.join(projectPath, "package.json");

    try {
        const pkgContent = await fs.readFile(pkgPath, "utf-8");
        const pkg = JSON.parse(pkgContent);

        // Validate required scripts exist
        const requiredScripts = ["build", "start", "test"];
        for (const script of requiredScripts) {
            if (!pkg.scripts?.[script]) {
                errors.push({
                    type: "invalid-content",
                    message: `Missing required npm script: ${script}`,
                    file: "package.json",
                });
            }
        }

        // Validate TypeScript dependencies for TS projects
        if (config.options.language === "ts") {
            if (!pkg.devDependencies?.typescript) {
                errors.push({
                    type: "invalid-content",
                    message: "TypeScript project missing typescript dependency",
                    file: "package.json",
                });
            }
        }

        // Validate ORM dependencies
        if (config.options.orm === "prisma") {
            if (!pkg.dependencies?.["@prisma/client"] && !pkg.devDependencies?.prisma) {
                errors.push({
                    type: "invalid-content",
                    message: "Prisma project missing prisma dependencies",
                    file: "package.json",
                });
            }
        }

        if (config.options.orm === "typeorm") {
            if (!pkg.dependencies?.typeorm) {
                errors.push({
                    type: "invalid-content",
                    message: "TypeORM project missing typeorm dependency",
                    file: "package.json",
                });
            }
        }

        // Validate framework dependencies
        if (config.options.framework === "express") {
            if (!pkg.dependencies?.express) {
                errors.push({
                    type: "invalid-content",
                    message: "Express project missing express dependency",
                    file: "package.json",
                });
            }
        }

        if (config.options.framework === "nestjs") {
            if (!pkg.dependencies?.["@nestjs/core"]) {
                errors.push({
                    type: "invalid-content",
                    message: "NestJS project missing @nestjs/core dependency",
                    file: "package.json",
                });
            }
        }

        // Validate auth dependencies
        if (config.options.modules.includes("auth")) {
            const hasJwtDep =
                pkg.dependencies?.jsonwebtoken ||
                pkg.dependencies?.["@nestjs/jwt"] ||
                pkg.dependencies?.bcryptjs ||
                pkg.dependencies?.bcrypt;
            if (!hasJwtDep) {
                warnings.push({
                    type: "recommendation",
                    message: "Auth module enabled but no JWT/bcrypt dependencies found",
                    file: "package.json",
                });
            }
        }
    } catch (err) {
        errors.push({
            type: "invalid-content",
            message: `Failed to parse package.json: ${err instanceof Error ? err.message : String(err)}`,
            file: "package.json",
        });
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

// ============================================================================
// Architecture-Specific Validators
// ============================================================================

/**
 * Validate DDD architecture structure
 */
export async function validateDDDStructure(projectPath: string): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    const expectedDirs = ["src/domain", "src/application", "src/infrastructure", "src/interfaces"];

    for (const dir of expectedDirs) {
        const fullPath = path.join(projectPath, dir);
        if (!(await fs.pathExists(fullPath))) {
            errors.push({
                type: "missing-dir",
                message: `DDD architecture missing layer: ${dir}`,
                file: dir,
            });
        }
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

/**
 * Validate Clean Architecture structure
 */
export async function validateCleanStructure(projectPath: string): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    const expectedDirs = ["src/entities", "src/use-cases", "src/adapters", "src/frameworks"];

    for (const dir of expectedDirs) {
        const fullPath = path.join(projectPath, dir);
        if (!(await fs.pathExists(fullPath))) {
            errors.push({
                type: "missing-dir",
                message: `Clean architecture missing layer: ${dir}`,
                file: dir,
            });
        }
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

/**
 * Validate Layered Architecture structure
 */
export async function validateLayeredStructure(projectPath: string): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    const expectedDirs = ["src/controllers", "src/services"];

    for (const dir of expectedDirs) {
        const fullPath = path.join(projectPath, dir);
        if (!(await fs.pathExists(fullPath))) {
            errors.push({
                type: "missing-dir",
                message: `Layered architecture missing layer: ${dir}`,
                file: dir,
            });
        }
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

// ============================================================================
// ArchForge Config Validator
// ============================================================================

/**
 * Validate archforge.yaml configuration file
 */
export async function validateArchforgeConfig(
    projectPath: string,
    config: ConfigurationEntry
): Promise<ValidationResult> {
    const startTime = Date.now();
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    const configPath = path.join(projectPath, "archforge.yaml");

    try {
        const content = await fs.readFile(configPath, "utf-8");

        // Basic validation - check for key sections
        if (!content.includes("name:")) {
            errors.push({
                type: "invalid-content",
                message: "archforge.yaml missing 'name' field",
                file: "archforge.yaml",
            });
        }

        if (!content.includes("layers:")) {
            errors.push({
                type: "invalid-content",
                message: "archforge.yaml missing 'layers' section",
                file: "archforge.yaml",
            });
        }

        // Validate architecture type is mentioned
        const archPattern = new RegExp(`type:\\s*['"]?${config.options.architecture}['"]?`, "i");
        if (!archPattern.test(content)) {
            warnings.push({
                type: "recommendation",
                message: `archforge.yaml may not reflect selected architecture: ${config.options.architecture}`,
                file: "archforge.yaml",
            });
        }
    } catch (err) {
        errors.push({
            type: "missing-file",
            message: "archforge.yaml not found or cannot be read",
            file: "archforge.yaml",
        });
    }

    return {
        passed: errors.length === 0,
        errors,
        warnings,
        duration: Date.now() - startTime,
    };
}

// ============================================================================
// Combined Validator
// ============================================================================

/**
 * Run all structural validations for a generated project
 */
export async function validateProjectStructure(
    projectPath: string,
    config: ConfigurationEntry
): Promise<ValidationResult> {
    const startTime = Date.now();
    const allErrors: ValidationError[] = [];
    const allWarnings: ValidationWarning[] = [];

    // Run all validators
    const validators = [
        validateRequiredFiles(projectPath, config.expectations.requiredFiles),
        validateRequiredDirs(projectPath, config.expectations.requiredDirs),
        validatePackageJson(projectPath, config),
        validateArchforgeConfig(projectPath, config),
    ];

    // Architecture-specific validation
    switch (config.options.architecture) {
        case "ddd":
            validators.push(validateDDDStructure(projectPath));
            break;
        case "clean":
            validators.push(validateCleanStructure(projectPath));
            break;
        case "layered":
            validators.push(validateLayeredStructure(projectPath));
            break;
    }

    // Content patterns if specified
    if (config.expectations.contentPatterns) {
        validators.push(validateContentPatterns(projectPath, config.expectations.contentPatterns));
    }

    // Wait for all validators
    const results = await Promise.all(validators);

    // Aggregate results
    for (const result of results) {
        allErrors.push(...result.errors);
        allWarnings.push(...result.warnings);
    }

    return {
        passed: allErrors.length === 0,
        errors: allErrors,
        warnings: allWarnings,
        duration: Date.now() - startTime,
    };
}

// ============================================================================
// Export
// ============================================================================

export const validators = {
    validateRequiredFiles,
    validateRequiredDirs,
    validateContentPatterns,
    validatePackageJson,
    validateDDDStructure,
    validateCleanStructure,
    validateLayeredStructure,
    validateArchforgeConfig,
    validateProjectStructure,
};
