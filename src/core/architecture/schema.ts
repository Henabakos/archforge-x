// src/core/architecture/schema.ts
import { z } from "zod";

// Layer schema with enhanced validation
export const layerSchema = z.object({
    name: z.string().min(1, "Layer name is required"),
    path: z.string().min(1, "Layer path is required").refine(
        (p) => !p.startsWith('/'),
        "Layer path must be relative (no leading slash)"
    ),
    description: z.string().optional(),
    allowedImports: z.array(z.string()).optional(),
    forbiddenImports: z.array(z.string()).optional(),
    canImport: z.array(z.string()).optional(),
    strict: z.boolean().optional(),
});

export const metadataSchema = z.object({
    type: z.enum(['clean', 'ddd', 'layered']),
    language: z.enum(['ts', 'js']),
    framework: z.string().optional(),
    orm: z.string().optional(),
    database: z.string().optional(),
    modules: z.array(z.string()).optional(),
    version: z.string().optional(),
});

// Enhanced naming schema with regex pattern support
export const namingPatternSchema = z.object({
    type: z.string(),
    match: z.string(),
    message: z.string().optional(),
});

export const namingSchema = z.object({
    services: z.string().optional(),
    repositories: z.string().optional(),
    controllers: z.string().optional(),
    entities: z.string().optional(),
    enforcePatterns: z.boolean().optional(),
    patterns: z.array(namingPatternSchema).optional(),
});

// File location rules schema
export const fileLocationRuleSchema = z.object({
    pattern: z.string(),
    allowedPaths: z.array(z.string()),
    severity: z.enum(['error', 'warning', 'info']).default('error'),
    message: z.string().optional(),
});

// Forbidden package rule schema
export const forbiddenPackageSchema = z.object({
    name: z.string(),
    message: z.string().optional(),
    severity: z.enum(['error', 'warning']).default('error'),
});

// Complexity rules schema
export const complexityRulesSchema = z.object({
    maxFileLines: z.number().positive().optional(),
    maxFunctionLines: z.number().positive().optional(),
    maxCyclomaticComplexity: z.number().positive().optional(),
});

// Import rules schema
export const importRulesSchema = z.object({
    forbiddenPackages: z.array(forbiddenPackageSchema).optional(),
    requireAbsoluteImports: z.boolean().optional(),
});

// Enhanced rules schema
export const rulesSchema = z.object({
    forbidDirectDbAccess: z.boolean().optional(),
    forbidFrameworkInDomain: z.boolean().optional(),
    enforceLayerBoundaries: z.boolean().optional(),
    fileLocations: z.array(fileLocationRuleSchema).optional(),
    imports: importRulesSchema.optional(),
    complexity: complexityRulesSchema.optional(),
});

export const customStructureSchema = z.object({
    enabled: z.boolean(),
    folders: z.array(z.object({ path: z.string() })),
});

// Ignore configuration schema
export const ignoreSchema = z.object({
    files: z.array(z.string()).optional(),
    patterns: z.array(z.string()).optional(),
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
    layers: z.array(layerSchema).min(1, "At least one layer must be defined"),
    naming: namingSchema.optional(),
    rules: rulesSchema.optional(),
    customStructure: customStructureSchema.optional(),
    strict: z.boolean().optional(),
    ignore: ignoreSchema.optional(),
});

/**
 * Validates that all layer references in canImport exist
 */
export function validateLayerReferences(config: z.infer<typeof architectureSchema>): void {
    const layerNames = new Set(config.layers.map(l => l.name));

    for (const layer of config.layers) {
        const imports = layer.canImport || layer.allowedImports || [];
        for (const importRef of imports) {
            if (!layerNames.has(importRef)) {
                const suggestions = findSimilarNames(importRef, [...layerNames]);
                const suggestionText = suggestions.length > 0
                    ? `\n\nDid you mean: "${suggestions[0]}"?`
                    : '';
                throw new Error(
                    `Layer "${layer.name}" references unknown layer "${importRef}" in canImport.${suggestionText}\n\n` +
                    `Available layers: ${[...layerNames].join(', ')}`
                );
            }
        }

        // Also check forbiddenImports
        for (const forbidden of layer.forbiddenImports || []) {
            if (!layerNames.has(forbidden)) {
                const suggestions = findSimilarNames(forbidden, [...layerNames]);
                const suggestionText = suggestions.length > 0
                    ? `\n\nDid you mean: "${suggestions[0]}"?`
                    : '';
                throw new Error(
                    `Layer "${layer.name}" references unknown layer "${forbidden}" in forbiddenImports.${suggestionText}\n\n` +
                    `Available layers: ${[...layerNames].join(', ')}`
                );
            }
        }
    }
}

/**
 * Find similar names using Levenshtein distance
 */
function findSimilarNames(target: string, candidates: string[]): string[] {
    return candidates
        .map(candidate => ({
            name: candidate,
            distance: levenshteinDistance(target.toLowerCase(), candidate.toLowerCase())
        }))
        .filter(item => item.distance <= 3) // Max 3 character difference
        .sort((a, b) => a.distance - b.distance)
        .map(item => item.name);
}

/**
 * Calculate Levenshtein distance between two strings
 */
function levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j] + 1
                );
            }
        }
    }

    return matrix[b.length][a.length];
}