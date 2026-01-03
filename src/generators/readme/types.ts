/**
 * README Generation System - Type Definitions
 * 
 * This module defines all types for the dynamic README generation system.
 * The system supports multiple audiences, conditional sections, and
 * configuration-aware content generation.
 */

import { GeneratorOptions } from "../generator";

// ============================================================================
// Audience Types
// ============================================================================

/**
 * Target audience for the generated README
 * - beginner: Step-by-step, assumes minimal knowledge
 * - standard: Concise, developer-focused (default)
 * - advanced: Architecture details, extension points, internals
 */
export type ReadmeAudience = "beginner" | "standard" | "advanced";

/**
 * Output format options
 */
export type ReadmeFormat = "markdown" | "html" | "plain";

// ============================================================================
// Section Types
// ============================================================================

/**
 * Unique identifiers for README sections
 */
export type SectionId =
    | "header"
    | "badges"
    | "overview"
    | "prerequisites"
    | "quickstart"
    | "installation"
    | "configuration"
    | "project-structure"
    | "architecture"
    | "api-reference"
    | "database"
    | "authentication"
    | "docker"
    | "ci-cd"
    | "testing"
    | "scripts"
    | "environment"
    | "customization"
    | "extension-points"
    | "troubleshooting"
    | "contributing"
    | "license"
    | "footer";

/**
 * Section priority for ordering
 */
export type SectionPriority = "required" | "recommended" | "optional";

/**
 * Condition function to determine if a section should be included
 */
export type SectionCondition = (options: GeneratorOptions) => boolean;

/**
 * Content generator function for a section
 */
export type SectionContentGenerator = (
    options: GeneratorOptions,
    audience: ReadmeAudience,
    context: ReadmeContext
) => string;

/**
 * Definition of a README section
 */
export interface SectionDefinition {
    /** Unique identifier */
    id: SectionId;
    /** Display title (can be empty for some sections like header) */
    title: string;
    /** Section priority */
    priority: SectionPriority;
    /** Order within the README (lower = earlier) */
    order: number;
    /** Condition to include this section */
    condition: SectionCondition;
    /** Audiences this section applies to */
    audiences: ReadmeAudience[];
    /** Content generator */
    render: SectionContentGenerator;
    /** Sub-sections (for nested content) */
    subSections?: SectionDefinition[];
}

// ============================================================================
// Context Types
// ============================================================================

/**
 * Runtime context passed to section renderers
 */
export interface ReadmeContext {
    /** Project name */
    projectName: string;
    /** Generated timestamp */
    generatedAt: Date;
    /** ArchForge version */
    archforgeVersion: string;
    /** Computed paths based on architecture */
    paths: ProjectPaths;
    /** Computed commands based on config */
    commands: ProjectCommands;
    /** Feature flags derived from options */
    features: FeatureFlags;
    /** Architecture-specific terminology */
    terminology: ArchitectureTerminology;
}

/**
 * Project paths that vary by architecture
 */
export interface ProjectPaths {
    /** Entry point file */
    entryPoint: string;
    /** Source directory */
    srcDir: string;
    /** Controllers/handlers location */
    controllers: string;
    /** Services/use cases location */
    services: string;
    /** Entities/models location */
    entities: string;
    /** Repository implementations */
    repositories: string;
    /** Configuration files */
    config: string;
    /** Database/ORM files */
    database: string;
    /** Middleware location */
    middleware: string;
    /** Routes definition */
    routes: string;
    /** Test files */
    tests: string;
}

/**
 * Commands that vary by config
 */
export interface ProjectCommands {
    /** Install dependencies */
    install: string;
    /** Start development server */
    dev: string;
    /** Build for production */
    build: string;
    /** Start production server */
    start: string;
    /** Run tests */
    test: string;
    /** Database migration */
    migrate?: string;
    /** Database seed */
    seed?: string;
    /** Generate ORM artifacts */
    generate?: string;
    /** Lint code */
    lint: string;
    /** Format code */
    format?: string;
}

/**
 * Feature flags derived from options
 */
export interface FeatureFlags {
    hasAuth: boolean;
    hasDocker: boolean;
    hasCiCd: boolean;
    hasOrm: boolean;
    hasPrisma: boolean;
    hasTypeOrm: boolean;
    hasSwagger: boolean;
    hasHealthCheck: boolean;
    hasRateLimiting: boolean;
    hasLogging: boolean;
    isTypeScript: boolean;
    isNestJs: boolean;
    isExpress: boolean;
}

/**
 * Architecture-specific terminology
 */
export interface ArchitectureTerminology {
    /** What we call the business logic layer */
    businessLayer: string;
    /** What we call data access */
    dataLayer: string;
    /** What we call HTTP handlers */
    handlerLayer: string;
    /** Architecture pattern name */
    patternName: string;
    /** Brief description */
    patternDescription: string;
}

// ============================================================================
// Generator Options
// ============================================================================

/**
 * Options for README generation
 */
export interface ReadmeGeneratorOptions {
    /** Target audience */
    audience: ReadmeAudience;
    /** Include table of contents */
    includeToc: boolean;
    /** Include badges */
    includeBadges: boolean;
    /** Custom sections to add */
    customSections?: SectionDefinition[];
    /** Sections to exclude */
    excludeSections?: SectionId[];
    /** Output format */
    format: ReadmeFormat;
    /** Generate separate files for each audience */
    generateAllAudiences: boolean;
}

/**
 * Default generator options
 */
export const DEFAULT_README_OPTIONS: ReadmeGeneratorOptions = {
    audience: "standard",
    includeToc: true,
    includeBadges: true,
    format: "markdown",
    generateAllAudiences: false,
};

// ============================================================================
// Output Types
// ============================================================================

/**
 * Generated README output
 */
export interface ReadmeOutput {
    /** Filename */
    filename: string;
    /** Content */
    content: string;
    /** Audience this was generated for */
    audience: ReadmeAudience;
    /** Sections included */
    sections: SectionId[];
}

/**
 * Full generation result
 */
export interface ReadmeGenerationResult {
    /** Primary README */
    primary: ReadmeOutput;
    /** Additional READMEs (for other audiences) */
    additional: ReadmeOutput[];
    /** Any warnings during generation */
    warnings: string[];
}
