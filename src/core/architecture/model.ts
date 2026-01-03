// src/core/architecture/model.ts

export type ArchitectureStyle = 'clean' | 'ddd' | 'layered';
export type ProjectLanguage = 'ts' | 'js';
export type Severity = 'error' | 'warning' | 'info';

export interface ArchitectureLayer {
    name: string;                 // Unique identifier, e.g., "domain"
    path: string;                 // Path relative to project root
    description?: string;
    allowedImports?: string[];    // Deprecated in favor of canImport
    forbiddenImports?: string[];
    canImport?: string[];         // Whitelist of layers this layer can import
    strict?: boolean;
}

export interface NamingPattern {
    type: string;                 // e.g., "service", "controller"
    match: string;                // Regex pattern, e.g., "^[A-Z][a-zA-Z]+Service$"
    message?: string;             // Custom error message
}

export interface NamingConventions {
    services?: string;            // e.g., "*Service"
    repositories?: string;        // e.g., "*Repository"
    controllers?: string;         // e.g., "*Controller"
    entities?: string;            // e.g., "*.entity.ts"
    enforcePatterns?: boolean;
    patterns?: NamingPattern[];
}

export interface FileLocationRule {
    pattern: string;              // e.g., "*.controller.ts"
    allowedPaths: string[];       // e.g., ["src/controllers/**"]
    severity: Severity;
    message?: string;
}

export interface ForbiddenPackage {
    name: string;
    message?: string;
    severity: 'error' | 'warning';
}

export interface ImportRules {
    forbiddenPackages?: ForbiddenPackage[];
    requireAbsoluteImports?: boolean;
}

export interface ComplexityRules {
    maxFileLines?: number;
    maxFunctionLines?: number;
    maxCyclomaticComplexity?: number;
}

export interface ArchitectureRules {
    forbidDirectDbAccess?: boolean;
    forbidFrameworkInDomain?: boolean;
    enforceLayerBoundaries?: boolean;
    fileLocations?: FileLocationRule[];
    imports?: ImportRules;
    complexity?: ComplexityRules;
}

export interface CustomStructure {
    enabled: boolean;
    folders: { path: string }[];
}

export interface IgnoreConfig {
    files?: string[];             // Specific files to ignore
    patterns?: string[];          // Glob patterns to ignore
}

export interface ProjectMetadata {
    type: ArchitectureStyle;
    language: ProjectLanguage;
    framework?: string;
    orm?: string;                 // e.g., "prisma", "sqlalchemy"
    database?: string;            // e.g., "postgresql", "sqlite"
    modules?: string[];
    version?: string;
}

export interface ArchitectureDefinition {
    version: string;
    name: string;
    extends?: string;
    project: {
        name: string;
        root?: string;
    };
    metadata: ProjectMetadata;
    layers: ArchitectureLayer[];
    naming?: NamingConventions;
    rules?: ArchitectureRules;
    customStructure?: CustomStructure;
    strict?: boolean;
    ignore?: IgnoreConfig;
}