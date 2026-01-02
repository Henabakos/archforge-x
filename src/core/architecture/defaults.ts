
import { ArchitectureDefinition } from "./model";

export const DDD_ARCHITECTURE: ArchitectureDefinition = {
    version: "1.0.0",
    name: "Domain-Driven Design",
    project: {
        name: "{{projectName}}",
        root: "."
    },
    metadata: {
        type: "ddd",
        language: "ts",
        framework: "express"
    },
    layers: [
        {
            name: "domain",
            path: "src/domain",
            description: "Core business logic and entities",
            canImport: []
        },
        {
            name: "application",
            path: "src/application",
            description: "Use cases and application services",
            canImport: ["domain"]
        },
        {
            name: "infrastructure",
            path: "src/infrastructure",
            description: "External concerns like DB, mailers, etc.",
            canImport: ["domain", "application"]
        },
        {
            name: "interfaces",
            path: "src/interfaces",
            description: "HTTP controllers, CLI, etc.",
            canImport: ["domain", "application", "infrastructure"]
        }
    ],
    naming: {
        entities: "*.entity.ts",
        services: "*Service",
        repositories: "*Repository",
        controllers: "*Controller"
    },
    rules: {
        forbidDirectDbAccess: true,
        forbidFrameworkInDomain: true,
        enforceLayerBoundaries: true
    }
};

export const CLEAN_ARCHITECTURE: ArchitectureDefinition = {
    version: "1.0.0",
    name: "Clean Architecture",
    project: {
        name: "{{projectName}}",
        root: "."
    },
    metadata: {
        type: "clean",
        language: "ts",
        framework: "express"
    },
    layers: [
        {
            name: "entities",
            path: "src/entities",
            description: "Enterprise business rules",
            canImport: []
        },
        {
            name: "use-cases",
            path: "src/use-cases",
            description: "Application business rules",
            canImport: ["entities"]
        },
        {
            name: "controllers",
            path: "src/controllers",
            description: "Interface adapters for controllers",
            canImport: ["entities", "use-cases"]
        },
        {
            name: "gateways",
            path: "src/gateways",
            description: "Interface adapters for external systems",
            canImport: ["entities", "use-cases"]
        }
    ],
    naming: {
        entities: "*.entity.ts",
        controllers: "*Controller"
    },
    rules: {
        forbidDirectDbAccess: true,
        forbidFrameworkInDomain: true,
        enforceLayerBoundaries: true
    }
};

export const LAYERED_ARCHITECTURE: ArchitectureDefinition = {
    version: "1.0.0",
    name: "Standard Layered",
    project: {
        name: "{{projectName}}",
        root: "."
    },
    metadata: {
        type: "layered",
        language: "ts",
        framework: "express"
    },
    layers: [
        {
            name: "controllers",
            path: "src/controllers",
            description: "Request handling",
            canImport: ["services"]
        },
        {
            name: "services",
            path: "src/services",
            description: "Business logic",
            canImport: ["repositories", "models"]
        },
        {
            name: "repositories",
            path: "src/repositories",
            description: "Data access",
            canImport: ["models"]
        },
        {
            name: "models",
            path: "src/models",
            description: "Data structures",
            canImport: []
        }
    ],
    naming: {
        controllers: "*Controller",
        services: "*Service",
        repositories: "*Repository"
    },
    rules: {
        enforceLayerBoundaries: true
    }
};
