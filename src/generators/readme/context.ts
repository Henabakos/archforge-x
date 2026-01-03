/**
 * README Generation System - Context Builder
 * 
 * Builds the runtime context based on generator options.
 * This determines paths, commands, and terminology for the target configuration.
 */

import { GeneratorOptions } from "../generator";
import {
    ReadmeContext,
    ProjectPaths,
    ProjectCommands,
    FeatureFlags,
    ArchitectureTerminology,
} from "./types";

// ============================================================================
// Context Builder
// ============================================================================

/**
 * Build the complete README context from generator options
 */
export function buildReadmeContext(options: GeneratorOptions): ReadmeContext {
    return {
        projectName: options.projectName || "my-app",
        generatedAt: new Date(),
        archforgeVersion: "1.0.0",
        paths: buildProjectPaths(options),
        commands: buildProjectCommands(options),
        features: buildFeatureFlags(options),
        terminology: buildTerminology(options),
    };
}

// ============================================================================
// Path Builders
// ============================================================================

/**
 * Build project paths based on architecture
 */
function buildProjectPaths(options: GeneratorOptions): ProjectPaths {
    const arch = options.architecture || "clean";
    const framework = options.framework || "express";
    
    // Base paths by architecture
    const archPaths: Record<string, Partial<ProjectPaths>> = {
        ddd: {
            entryPoint: "src/main.ts",
            srcDir: "src",
            controllers: "src/interfaces/http/controllers",
            services: "src/application/services",
            entities: "src/domain/entities",
            repositories: "src/infrastructure/database/repositories",
            config: "src/config",
            database: "src/infrastructure/database",
            middleware: "src/infrastructure/middleware",
            routes: "src/interfaces/http/routes",
            tests: "tests",
        },
        clean: {
            entryPoint: "src/main.ts",
            srcDir: "src",
            controllers: "src/controllers",
            services: "src/use-cases",
            entities: "src/entities",
            repositories: "src/gateways",
            config: "src/frameworks/config",
            database: "src/frameworks/database",
            middleware: "src/frameworks/middleware",
            routes: "src/adapters/routes",
            tests: "tests",
        },
        layered: {
            entryPoint: "src/main.ts",
            srcDir: "src",
            controllers: "src/controllers",
            services: "src/services",
            entities: "src/models",
            repositories: "src/repositories",
            config: "src/config",
            database: "src/database",
            middleware: "src/middleware",
            routes: "src/routes",
            tests: "tests",
        },
    };

    // NestJS-specific overrides
    if (framework === "nestjs") {
        return {
            entryPoint: "src/main.ts",
            srcDir: "src",
            controllers: arch === "ddd" 
                ? "src/interfaces/http/controllers"
                : arch === "clean"
                    ? "src/presentation/controllers"
                    : "src/controllers",
            services: arch === "ddd"
                ? "src/application/services"
                : arch === "clean"
                    ? "src/core/use-cases"
                    : "src/services",
            entities: arch === "ddd"
                ? "src/domain/entities"
                : arch === "clean"
                    ? "src/core/entities"
                    : "src/entities",
            repositories: arch === "ddd"
                ? "src/infrastructure/repositories"
                : "src/infrastructure/repositories",
            config: "src/common/config",
            database: "src/infrastructure/database",
            middleware: "src/common/middleware",
            routes: "N/A (NestJS uses decorators)",
            tests: "test",
        };
    }

    return archPaths[arch] as ProjectPaths || archPaths.clean as ProjectPaths;
}

// ============================================================================
// Command Builders
// ============================================================================

/**
 * Build project commands based on configuration
 */
function buildProjectCommands(options: GeneratorOptions): ProjectCommands {
    const isTypeScript = options.language === "ts";
    const orm = options.orm || "none";
    const framework = options.framework || "express";

    const baseCommands: ProjectCommands = {
        install: "npm install",
        dev: framework === "nestjs" ? "npm run start:dev" : "npm run start:dev",
        build: "npm run build",
        start: framework === "nestjs" ? "npm run start:prod" : "npm start",
        test: "npm test",
        lint: "npm run lint",
    };

    // Add ORM-specific commands
    if (orm === "prisma") {
        baseCommands.generate = "npx prisma generate";
        baseCommands.migrate = "npx prisma migrate dev";
        baseCommands.seed = "npx prisma db seed";
    } else if (orm === "typeorm") {
        baseCommands.migrate = "npm run typeorm:run";
        baseCommands.generate = "npm run typeorm:generate";
    }

    // Add format command if TypeScript
    if (isTypeScript) {
        baseCommands.format = "npm run format";
    }

    return baseCommands;
}

// ============================================================================
// Feature Flag Builders
// ============================================================================

/**
 * Build feature flags from options
 */
function buildFeatureFlags(options: GeneratorOptions): FeatureFlags {
    const modules = options.modules || [];
    const orm = options.orm || "none";
    const framework = options.framework || "express";

    return {
        hasAuth: modules.includes("auth"),
        hasDocker: modules.includes("docker"),
        hasCiCd: modules.includes("ci"),
        hasOrm: orm !== "none",
        hasPrisma: orm === "prisma",
        hasTypeOrm: orm === "typeorm",
        hasSwagger: framework === "nestjs", // NestJS always includes Swagger
        hasHealthCheck: true, // Always included
        hasRateLimiting: true, // Always included
        hasLogging: true, // Always included
        isTypeScript: options.language === "ts",
        isNestJs: framework === "nestjs",
        isExpress: framework === "express",
    };
}

// ============================================================================
// Terminology Builders
// ============================================================================

/**
 * Build architecture-specific terminology
 */
function buildTerminology(options: GeneratorOptions): ArchitectureTerminology {
    const arch = options.architecture || "clean";

    const terminology: Record<string, ArchitectureTerminology> = {
        ddd: {
            businessLayer: "Domain Layer",
            dataLayer: "Infrastructure Layer",
            handlerLayer: "Interfaces Layer",
            patternName: "Domain-Driven Design (DDD)",
            patternDescription: "Organizes code around business domains with clear separation between domain logic, application services, and infrastructure concerns.",
        },
        clean: {
            businessLayer: "Use Cases",
            dataLayer: "Gateways",
            handlerLayer: "Controllers",
            patternName: "Clean Architecture",
            patternDescription: "Emphasizes separation of concerns through concentric layers where dependencies only point inward toward business rules.",
        },
        layered: {
            businessLayer: "Services",
            dataLayer: "Repositories",
            handlerLayer: "Controllers",
            patternName: "Layered Architecture",
            patternDescription: "Traditional horizontal layers (Controller → Service → Repository) where each layer only communicates with adjacent layers.",
        },
    };

    return terminology[arch] || terminology.clean;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get the database name for display
 */
export function getDatabaseDisplayName(database?: string): string {
    const names: Record<string, string> = {
        postgresql: "PostgreSQL",
        mysql: "MySQL",
        sqlite: "SQLite",
        mongodb: "MongoDB",
    };
    return names[database || ""] || database || "Database";
}

/**
 * Get the ORM name for display
 */
export function getOrmDisplayName(orm?: string): string {
    const names: Record<string, string> = {
        prisma: "Prisma",
        typeorm: "TypeORM",
        none: "None",
    };
    return names[orm || "none"] || orm || "None";
}

/**
 * Get framework display name
 */
export function getFrameworkDisplayName(framework?: string): string {
    const names: Record<string, string> = {
        express: "Express.js",
        nestjs: "NestJS",
    };
    return names[framework || "express"] || framework || "Express.js";
}
