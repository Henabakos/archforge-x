/**
 * Configuration Matrix for ArchForge X Test Harness
 * 
 * This module defines all valid configuration combinations that the generator
 * supports. Invalid combinations are prevented at the type level and through
 * explicit validation rules.
 * 
 * Design Decisions:
 * - Uses TypeScript's type system to catch invalid combinations at compile time
 * - Matrix is defined declaratively for easy extension
 * - Constraint functions allow complex validation rules
 * - Each config has a unique ID for clear test reporting
 */

// ============================================================================
// Type Definitions
// ============================================================================

export type Language = "ts" | "js";
export type Framework = "express" | "nestjs";
export type Architecture = "ddd" | "clean" | "layered";
export type ORM = "prisma" | "typeorm" | "none";
export type Database = "postgresql" | "mysql" | "sqlite" | "mongodb";
export type Module = "auth" | "docker" | "ci";

/**
 * A single configuration combination for the generator
 */
export interface ConfigurationEntry {
    /** Unique identifier for this configuration (used in reports) */
    id: string;
    /** Human-readable description */
    description: string;
    /** Generator options */
    options: {
        language: Language;
        framework: Framework;
        architecture: Architecture;
        orm: ORM;
        database?: Database;
        modules: Module[];
    };
    /** Expected characteristics for validation */
    expectations: {
        /** Key files that must exist after generation */
        requiredFiles: string[];
        /** Directories that must exist */
        requiredDirs: string[];
        /** Optional: specific file content patterns to verify */
        contentPatterns?: Record<string, RegExp>;
    };
    /** Tags for filtering tests (e.g., "quick", "full", "db-required") */
    tags: string[];
    /** Estimated time in seconds (for scheduling optimization) */
    estimatedTime?: number;
}

/**
 * Constraint function type for validating combinations
 */
type ConstraintFn = (entry: ConfigurationEntry) => boolean;

// ============================================================================
// Constraint Rules (Invalid Combination Prevention)
// ============================================================================

/**
 * Constraint: MongoDB only works with TypeORM (Prisma has limited MongoDB support)
 */
const mongodbOrmConstraint: ConstraintFn = (entry) => {
    if (entry.options.database === "mongodb") {
        return entry.options.orm === "typeorm";
    }
    return true;
};

/**
 * Constraint: When ORM is "none", database should not be set
 */
const noOrmNoDatabaseConstraint: ConstraintFn = (entry) => {
    if (entry.options.orm === "none") {
        return entry.options.database === undefined;
    }
    return true;
};

/**
 * Constraint: Auth module requires an ORM for user storage
 */
const authRequiresOrmConstraint: ConstraintFn = (entry) => {
    if (entry.options.modules.includes("auth")) {
        return entry.options.orm !== "none";
    }
    return true;
};

/**
 * Constraint: NestJS requires TypeScript (NestJS is TypeScript-first framework)
 */
const nestjsRequiresTypescriptConstraint: ConstraintFn = (entry) => {
    if (entry.options.framework === "nestjs") {
        return entry.options.language === "ts";
    }
    return true;
};

/**
 * All constraint rules that must pass for a valid configuration
 */
const CONSTRAINTS: ConstraintFn[] = [
    mongodbOrmConstraint,
    noOrmNoDatabaseConstraint,
    authRequiresOrmConstraint,
    nestjsRequiresTypescriptConstraint,
];

/**
 * Validate a configuration against all constraints
 */
export function isValidConfiguration(entry: ConfigurationEntry): boolean {
    return CONSTRAINTS.every((constraint) => constraint(entry));
}

// ============================================================================
// Expected Files/Dirs by Feature
// ============================================================================

/**
 * Base files required for all Node.js projects
 */
const BASE_FILES = [
    "package.json",
    "tsconfig.json",
    "archforge.yaml",
    ".gitignore",
    ".env.example",
];

const BASE_DIRS = ["src"];

/**
 * Files expected per architecture type
 */
const ARCHITECTURE_FILES: Record<Architecture, string[]> = {
    ddd: [
        "src/domain/entities/user.entity.ts",
        "src/domain/repositories/user.repository.interface.ts",
        "src/application/services/user.service.ts",
    ],
    clean: [
        "src/entities/user.entity.ts",
        "src/use-cases/user/create-user.use-case.ts",
    ],
    layered: [
        "src/services/user.service.ts",
        "src/controllers/user.controller.ts",
    ],
};

/**
 * Files expected per ORM type
 */
const ORM_FILES: Record<ORM, string[]> = {
    prisma: ["prisma/schema.prisma"],
    typeorm: ["src/config/data-source.ts"],
    none: [],
};

/**
 * Files expected per module
 */
const MODULE_FILES: Record<Module, string[]> = {
    auth: [], // Auth files vary by architecture
    docker: ["Dockerfile", "docker-compose.yml"],
    ci: [".github/workflows/ci.yml"],
};

/**
 * Framework-specific files
 */
const FRAMEWORK_FILES: Record<Framework, string[]> = {
    express: ["src/app.ts"],
    nestjs: ["src/main.ts", "src/app.module.ts"],
};

// ============================================================================
// Matrix Generation
// ============================================================================

/**
 * Generate expected files for a configuration
 */
function getExpectedFiles(options: ConfigurationEntry["options"]): string[] {
    const files = [
        ...BASE_FILES,
        ...FRAMEWORK_FILES[options.framework],
        ...(ARCHITECTURE_FILES[options.architecture] || []),
        ...(ORM_FILES[options.orm] || []),
    ];

    // Add module-specific files
    for (const mod of options.modules) {
        files.push(...(MODULE_FILES[mod] || []));
    }

    // Adjust for JavaScript projects
    if (options.language === "js") {
        return files.map((f) =>
            f.endsWith(".ts") && !f.includes("tsconfig") ? f.replace(".ts", ".js") : f
        );
    }

    return files;
}

/**
 * Generate expected directories for a configuration
 */
function getExpectedDirs(options: ConfigurationEntry["options"]): string[] {
    const dirs = [...BASE_DIRS];

    if (options.orm === "prisma") {
        dirs.push("prisma");
    }

    if (options.modules.includes("ci")) {
        dirs.push(".github", ".github/workflows");
    }

    return dirs;
}

/**
 * Generate a unique configuration ID
 */
function generateConfigId(options: ConfigurationEntry["options"]): string {
    const parts = [
        options.language,
        options.framework,
        options.architecture,
        options.orm,
        options.database || "nodb",
        options.modules.length > 0 ? options.modules.sort().join("-") : "base",
    ];
    return parts.join("_");
}

/**
 * Create a configuration entry
 */
function createEntry(
    options: ConfigurationEntry["options"],
    tags: string[] = []
): ConfigurationEntry {
    const id = generateConfigId(options);
    const description = `${options.language.toUpperCase()}/${options.framework} with ${options.architecture} arch, ${options.orm}${options.database ? `/${options.database}` : ""} [${options.modules.join(", ") || "base"}]`;

    return {
        id,
        description,
        options,
        expectations: {
            requiredFiles: getExpectedFiles(options),
            requiredDirs: getExpectedDirs(options),
        },
        tags: [
            ...tags,
            options.language,
            options.framework,
            options.architecture,
            options.orm,
            ...(options.database ? [options.database] : []),
            ...options.modules,
        ],
        estimatedTime: calculateEstimatedTime(options),
    };
}

/**
 * Estimate test duration based on configuration complexity
 */
function calculateEstimatedTime(options: ConfigurationEntry["options"]): number {
    let time = 30; // Base time in seconds

    // NestJS takes longer to compile
    if (options.framework === "nestjs") time += 15;

    // ORMs add setup time
    if (options.orm === "prisma") time += 10;
    if (options.orm === "typeorm") time += 10;

    // Auth adds complexity
    if (options.modules.includes("auth")) time += 10;

    return time;
}

// ============================================================================
// Configuration Matrix Definition
// ============================================================================

/**
 * All possible option values
 */
const LANGUAGES: Language[] = ["ts", "js"];
const FRAMEWORKS: Framework[] = ["express", "nestjs"];
const ARCHITECTURES: Architecture[] = ["ddd", "clean", "layered"];
const ORMS: ORM[] = ["prisma", "typeorm", "none"];
const DATABASES: Database[] = ["postgresql", "mysql", "sqlite", "mongodb"];
const ALL_MODULES: Module[][] = [
    [],
    ["auth"],
    ["docker"],
    ["ci"],
    ["auth", "docker"],
    ["auth", "ci"],
    ["docker", "ci"],
    ["auth", "docker", "ci"],
];

/**
 * Generate the full configuration matrix
 * This creates all valid combinations programmatically
 */
export function generateFullMatrix(): ConfigurationEntry[] {
    const entries: ConfigurationEntry[] = [];

    for (const language of LANGUAGES) {
        for (const framework of FRAMEWORKS) {
            for (const architecture of ARCHITECTURES) {
                for (const orm of ORMS) {
                    // For "none" ORM, no database needed
                    if (orm === "none") {
                        for (const modules of ALL_MODULES) {
                            const entry = createEntry({
                                language,
                                framework,
                                architecture,
                                orm,
                                database: undefined,
                                modules,
                            });

                            if (isValidConfiguration(entry)) {
                                entries.push(entry);
                            }
                        }
                    } else {
                        // With ORM, iterate through databases
                        for (const database of DATABASES) {
                            for (const modules of ALL_MODULES) {
                                const entry = createEntry({
                                    language,
                                    framework,
                                    architecture,
                                    orm,
                                    database,
                                    modules,
                                });

                                if (isValidConfiguration(entry)) {
                                    entries.push(entry);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    return entries;
}

/**
 * Generate a minimal "smoke test" matrix for quick CI validation
 * Covers key combinations without exhaustive testing
 */
export function generateSmokeTestMatrix(): ConfigurationEntry[] {
    const smokeConfigs: Array<ConfigurationEntry["options"]> = [
        // TypeScript Express with each architecture
        { language: "ts", framework: "express", architecture: "ddd", orm: "prisma", database: "postgresql", modules: [] },
        { language: "ts", framework: "express", architecture: "clean", orm: "typeorm", database: "postgresql", modules: [] },
        { language: "ts", framework: "express", architecture: "layered", orm: "none", modules: [] },

        // TypeScript NestJS with each architecture
        { language: "ts", framework: "nestjs", architecture: "ddd", orm: "prisma", database: "postgresql", modules: [] },
        { language: "ts", framework: "nestjs", architecture: "clean", orm: "typeorm", database: "mysql", modules: [] },
        { language: "ts", framework: "nestjs", architecture: "layered", orm: "none", modules: [] },

        // JavaScript variants
        { language: "js", framework: "express", architecture: "layered", orm: "prisma", database: "sqlite", modules: [] },
        { language: "js", framework: "nestjs", architecture: "ddd", orm: "typeorm", database: "postgresql", modules: [] },

        // With all modules enabled
        { language: "ts", framework: "express", architecture: "ddd", orm: "prisma", database: "postgresql", modules: ["auth", "docker", "ci"] },
        { language: "ts", framework: "nestjs", architecture: "clean", orm: "typeorm", database: "postgresql", modules: ["auth", "docker", "ci"] },
    ];

    return smokeConfigs
        .map((options) => createEntry(options, ["smoke"]))
        .filter(isValidConfiguration);
}

/**
 * Filter matrix by tags
 */
export function filterByTags(
    matrix: ConfigurationEntry[],
    includeTags: string[] = [],
    excludeTags: string[] = []
): ConfigurationEntry[] {
    return matrix.filter((entry) => {
        // Must include all specified tags (if any)
        if (includeTags.length > 0) {
            if (!includeTags.every((tag) => entry.tags.includes(tag))) {
                return false;
            }
        }

        // Must not include any excluded tags
        if (excludeTags.length > 0) {
            if (excludeTags.some((tag) => entry.tags.includes(tag))) {
                return false;
            }
        }

        return true;
    });
}

/**
 * Get matrix statistics
 */
export function getMatrixStats(matrix: ConfigurationEntry[]): {
    total: number;
    byLanguage: Record<string, number>;
    byFramework: Record<string, number>;
    byArchitecture: Record<string, number>;
    byOrm: Record<string, number>;
    estimatedTotalTime: number;
} {
    const stats = {
        total: matrix.length,
        byLanguage: {} as Record<string, number>,
        byFramework: {} as Record<string, number>,
        byArchitecture: {} as Record<string, number>,
        byOrm: {} as Record<string, number>,
        estimatedTotalTime: 0,
    };

    for (const entry of matrix) {
        const { language, framework, architecture, orm } = entry.options;

        stats.byLanguage[language] = (stats.byLanguage[language] || 0) + 1;
        stats.byFramework[framework] = (stats.byFramework[framework] || 0) + 1;
        stats.byArchitecture[architecture] = (stats.byArchitecture[architecture] || 0) + 1;
        stats.byOrm[orm] = (stats.byOrm[orm] || 0) + 1;
        stats.estimatedTotalTime += entry.estimatedTime || 30;
    }

    return stats;
}

// ============================================================================
// Exports
// ============================================================================

export const FULL_MATRIX = generateFullMatrix();
export const SMOKE_MATRIX = generateSmokeTestMatrix();

// Quick access to matrix statistics
export const MATRIX_STATS = getMatrixStats(FULL_MATRIX);
