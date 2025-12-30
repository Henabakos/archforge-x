// src/core/architecture/model.ts

export type ArchitectureStyle = 'clean' | 'ddd' | 'layered' | 'hexagonal' | 'microservices';
export type ProjectLanguage = 'ts' | 'js' | 'py' | 'go';

export interface ArchitectureLayer {
    name: string;                 // Unique identifier, e.g., "domain"
    path: string;                 // Path relative to project root, supports {{placeholders}}
    description?: string;         // Documentation for the layer
    allowedImports?: string[];    // Whitelist: ONLY these layers can be imported
    forbiddenImports?: string[];  // Blacklist: These layers CANNOT be imported
    strict?: boolean;             // If true, violations are treated as Errors instead of Warnings
}

export interface ProjectMetadata {
    type: ArchitectureStyle;
    language: ProjectLanguage;
    framework?: string;
    modules?: string[];           // Optional modules enabled (e.g., "auth", "docker")
    version?: string;             // Project version
}

export interface ArchitectureDefinition {
    version: string;              // Schema version (e.g., "1.0")
    name: string;                 // Architecture name
    extends?: string;             // Path to a base configuration file to inherit from
    project: {
        name: string;
        root?: string;            // Root directory (default: current)
    };
    metadata: ProjectMetadata;
    layers: ArchitectureLayer[];
    strict?: boolean;             // Global strict mode switch
}