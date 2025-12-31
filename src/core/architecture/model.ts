// src/core/architecture/model.ts

export type ArchitectureStyle = 'clean' | 'ddd' | 'layered' | 'hexagonal' | 'microservices' | 'mvc';
export type ProjectLanguage = 'ts' | 'js' | 'py' | 'go';

export interface ArchitectureLayer {
    name: string;                 // Unique identifier, e.g., "domain"
    path: string;                 // Path relative to project root
    description?: string;
    allowedImports?: string[];    // Deprecated in favor of canImport
    forbiddenImports?: string[];
    canImport?: string[];         // Whitelist of layers this layer can import
    strict?: boolean;
}

export interface NamingConventions {
    services?: string;            // e.g., "*Service"
    repositories?: string;        // e.g., "*Repository"
    controllers?: string;         // e.g., "*Controller"
    entities?: string;            // e.g., "*.entity.ts"
}

export interface ArchitectureRules {
    forbidDirectDbAccess?: boolean;
    forbidFrameworkInDomain?: boolean;
    enforceLayerBoundaries?: boolean;
}

export interface CustomStructure {
    enabled: boolean;
    folders: { path: string }[];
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
}