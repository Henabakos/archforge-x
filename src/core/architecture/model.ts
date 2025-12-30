export interface ArchitectureLayer {
    name: string;                 // e.g., "domain", "application"
    path: string;                 // folder path relative to project root
    allowedImports?: string[];    // optional whitelist of layers that can be imported
    forbiddenImports?: string[];  // optional blacklist of layers that cannot be imported
}

export interface ArchitectureDefinition {
    project: {
        name: string;
        language: string;           // e.g., "typescript"
        framework?: string;         // optional framework, e.g., "nestjs"
    };
    layers: ArchitectureLayer[];
}
