// src/core/architecture/schema.ts
import { z } from "zod";

export const layerSchema = z.object({
    name: z.string().min(1),
    path: z.string().min(1),
    description: z.string().optional(),
    allowedImports: z.array(z.string()).optional(),
    forbiddenImports: z.array(z.string()).optional(),
    canImport: z.array(z.string()).optional(),
    strict: z.boolean().optional(),
});

export const metadataSchema = z.object({
    type: z.enum(['clean', 'ddd', 'layered', 'hexagonal', 'microservices', 'mvc']),
    language: z.enum(['ts', 'js', 'py', 'go']),
    framework: z.string().optional(),
    orm: z.string().optional(),
    database: z.string().optional(),
    modules: z.array(z.string()).optional(),
    version: z.string().optional(),
});

export const namingSchema = z.object({
    services: z.string().optional(),
    repositories: z.string().optional(),
    controllers: z.string().optional(),
    entities: z.string().optional(),
});

export const rulesSchema = z.object({
    forbidDirectDbAccess: z.boolean().optional(),
    forbidFrameworkInDomain: z.boolean().optional(),
    enforceLayerBoundaries: z.boolean().optional(),
});

export const customStructureSchema = z.object({
    enabled: z.boolean(),
    folders: z.array(z.object({ path: z.string() })),
});

export const architectureSchema = z.object({
    version: z.string().default("1.0"),
    name: z.string(),
    extends: z.string().optional(),
    project: z.object({
        name: z.string(),
        root: z.string().optional(),
    }),
    metadata: metadataSchema,
    layers: z.array(layerSchema),
    naming: namingSchema.optional(),
    rules: rulesSchema.optional(),
    customStructure: customStructureSchema.optional(),
    strict: z.boolean().optional(),
});