/**
 * ArchForge X - Rules Engine Tests
 * 
 * Tests for the enhanced rules engine with intelligent suggestions
 */

import { enforceRules, reportFixSuggestions, FixSuggestion } from "../src/rules/engine";
import { ImportViolation } from "../src/analyzers/dependency";
import { ArchitectureDefinition } from "../src/core/architecture/model";

describe("RulesEngine", () => {
    const createArchitecture = (): ArchitectureDefinition => ({
        version: "1.0",
        name: "test-project",
        project: { name: "test" },
        metadata: { type: "clean", language: "ts" },
        layers: [
            { name: "domain", path: "src/domain" },
            { name: "application", path: "src/application", canImport: ["domain"] },
            { name: "infrastructure", path: "src/infrastructure", canImport: ["domain", "application"] },
            { name: "interfaces", path: "src/interfaces", canImport: ["domain", "application"] }
        ]
    });

    describe("enforceRules", () => {
        it("should suggest fix for layer boundary violations", () => {
            const violations: ImportViolation[] = [{
                file: "src/domain/user.ts",
                line: 1,
                fromLayer: "domain",
                importedLayer: "infrastructure",
                importPath: "../infrastructure/repo",
                type: "forbidden",
                severity: "error",
                message: "Layer 'domain' cannot import from 'infrastructure'"
            }];

            const suggestions = enforceRules(violations);

            expect(suggestions).toBeDefined();
            expect(suggestions.length).toBeGreaterThan(0);
        });

        it("should provide architectural principle in suggestions", () => {
            const violations: ImportViolation[] = [{
                file: "src/domain/user.ts",
                line: 1,
                fromLayer: "domain",
                importedLayer: "infrastructure",
                importPath: "../infrastructure/repo",
                type: "forbidden",
                severity: "error",
                message: "Layer 'domain' cannot import from 'infrastructure'"
            }];

            const suggestions = enforceRules(violations);

            // Should contain principle name
            expect(suggestions[0]?.principle).toBeDefined();
        });
    });

    describe("reportFixSuggestions", () => {
        it("should return no suggestions for no violations", () => {
            const suggestions = enforceRules([]);

            expect(suggestions).toHaveLength(0);
        });
    });
});
