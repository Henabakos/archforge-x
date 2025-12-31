// src/core/architecture/schema.ts
import { z } from "zod";

export const layerSchema = z.object({
    name: z.string().min(1),
    path: z.string().min(1),
    description: z.string().optional(),
    allowedImports: z.array(z.string()).optional(),
    forbiddenImports: z.array(z.string()).optional(),
    strict: z.boolean().optional(),
});

export const metadataSchema = z.object({
    type: z.enum(['clean', 'ddd', 'layered', 'hexagonal', 'microservices']),
    language: z.enum(['ts', 'js', 'py', 'go']),
    framework: z.string().optional(),
    modules: z.array(z.string()).optional(),
    version: z.string().optional(),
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
    strict: z.boolean().optional(),
});