/**
 * ArchForge X - Schema Validation Tests
 * 
 * These tests validate the enhanced architecture schema functionality
 */

import { z } from "zod";
import { 
    layerSchema, 
    architectureSchema,
    fileLocationRuleSchema,
    forbiddenPackageSchema,
    complexityRulesSchema,
    importRulesSchema,
    ignoreSchema,
    validateLayerReferences
} from "../src/core/architecture/schema";

describe("Schema Validation", () => {
    describe("layerSchema", () => {
        it("should validate a valid layer definition", () => {
            const validLayer = {
                name: "domain",
                path: "src/domain",
                canImport: ["shared"]
            };
            
            const result = layerSchema.safeParse(validLayer);
            expect(result.success).toBe(true);
        });

        it("should accept layer without canImport", () => {
            const layer = {
                name: "shared",
                path: "src/shared"
            };
            
            const result = layerSchema.safeParse(layer);
            expect(result.success).toBe(true);
        });

        it("should reject layer without name", () => {
            const invalidLayer = {
                path: "src/domain"
            };
            
            const result = layerSchema.safeParse(invalidLayer);
            expect(result.success).toBe(false);
        });

        it("should reject layer without path", () => {
            const invalidLayer = {
                name: "domain"
            };
            
            const result = layerSchema.safeParse(invalidLayer);
            expect(result.success).toBe(false);
        });
    });

    describe("fileLocationRuleSchema", () => {
        it("should validate a valid file location rule", () => {
            const rule = {
                pattern: "*.controller.ts",
                allowedPaths: ["src/controllers/**"],
                message: "Controllers must be in src/controllers",
                severity: "error"
            };
            
            const result = fileLocationRuleSchema.safeParse(rule);
            expect(result.success).toBe(true);
        });

        it("should accept rule without message", () => {
            const rule = {
                pattern: "*.service.ts",
                allowedPaths: ["src/services/**"],
                severity: "warning"
            };
            
            const result = fileLocationRuleSchema.safeParse(rule);
            expect(result.success).toBe(true);
        });
    });

    describe("forbiddenPackageSchema", () => {
        it("should validate a forbidden package rule", () => {
            const rule = {
                name: "lodash",
                message: "Use native methods instead",
                severity: "warning"
            };
            
            const result = forbiddenPackageSchema.safeParse(rule);
            expect(result.success).toBe(true);
        });

        it("should accept rule without message", () => {
            const rule = {
                name: "moment",
                severity: "error"
            };
            
            const result = forbiddenPackageSchema.safeParse(rule);
            expect(result.success).toBe(true);
        });
    });

    describe("complexityRulesSchema", () => {
        it("should validate complexity rules", () => {
            const rules = {
                maxFileLines: 300,
                maxFunctionLines: 50,
                maxCyclomaticComplexity: 10
            };
            
            const result = complexityRulesSchema.safeParse(rules);
            expect(result.success).toBe(true);
        });

        it("should accept empty rules object", () => {
            const rules = {};
            
            const result = complexityRulesSchema.safeParse(rules);
            expect(result.success).toBe(true);
        });
    });

    describe("importRulesSchema", () => {
        it("should validate import rules", () => {
            const rules = {
                forbiddenPackages: [{ name: "lodash", severity: "error" as const }],
                requireAbsoluteImports: true
            };
            
            const result = importRulesSchema.safeParse(rules);
            expect(result.success).toBe(true);
        });
    });

    describe("ignoreSchema", () => {
        it("should validate ignore patterns", () => {
            const ignore = {
                files: ["**/*.test.ts", "**/*.spec.ts"],
                patterns: ["node_modules/**", "dist/**"]
            };
            
            const result = ignoreSchema.safeParse(ignore);
            expect(result.success).toBe(true);
        });
    });

    describe("architectureSchema", () => {
        it("should validate a complete architecture definition", () => {
            const arch = {
                version: "1.0",
                name: "test-project",
                project: { name: "test" },
                metadata: { type: "clean", language: "ts" },
                layers: [
                    { name: "domain", path: "src/domain" },
                    { name: "application", path: "src/application", canImport: ["domain"] }
                ]
            };
            
            const result = architectureSchema.safeParse(arch);
            expect(result.success).toBe(true);
        });

        it("should accept architecture with optional fields", () => {
            const arch = {
                version: "1.0",
                name: "full-project",
                project: { name: "test", root: "./" },
                metadata: { type: "ddd", language: "ts", framework: "express", orm: "prisma" },
                layers: [
                    { name: "domain", path: "src/domain" }
                ],
                ignore: {
                    files: ["**/*.test.ts"]
                },
                rules: {
                    complexity: {
                        maxFileLines: 200
                    }
                }
            };
            
            const result = architectureSchema.safeParse(arch);
            expect(result.success).toBe(true);
        });
    });

    describe("validateLayerReferences", () => {
        const createArch = (layers: Array<{ name: string; path: string; canImport?: string[] }>) => ({
            version: "1.0",
            name: "test",
            project: { name: "test" },
            metadata: { type: "clean" as const, language: "ts" as const },
            layers
        });

        it("should pass when all references are valid", () => {
            const arch = createArch([
                { name: "domain", path: "src/domain" },
                { name: "application", path: "src/application", canImport: ["domain"] },
                { name: "infrastructure", path: "src/infra", canImport: ["domain", "application"] }
            ]);
            
            // validateLayerReferences throws on error, so no error means success
            expect(() => validateLayerReferences(arch)).not.toThrow();
        });

        it("should throw error for invalid layer references", () => {
            const arch = createArch([
                { name: "domain", path: "src/domain" },
                { name: "application", path: "src/application", canImport: ["domian"] } // typo
            ]);
            
            expect(() => validateLayerReferences(arch)).toThrow();
        });
    });
});
