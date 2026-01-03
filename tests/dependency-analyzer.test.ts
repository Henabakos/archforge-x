/**
 * ArchForge X - Dependency Analyzer Tests
 * 
 * These tests validate the dependency analyzer functionality including
 * ignore directives and rule enforcement.
 */

import { analyzeDependencies, ImportViolation } from "../src/analyzers/dependency";
import { ArchitectureDefinition, ArchitectureLayer } from "../src/core/architecture/model";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

describe("DependencyAnalyzer", () => {
    let tempDir: string;

    beforeEach(() => {
        // Create a temporary directory for test files
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "archforge-test-"));
    });

    afterEach(() => {
        // Clean up temp directory
        fs.rmSync(tempDir, { recursive: true, force: true });
    });

    const createTestFile = (relativePath: string, content: string): string => {
        const fullPath = path.join(tempDir, relativePath);
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(fullPath, content);
        return fullPath;
    };

    const createArchitecture = (layers: ArchitectureLayer[]): ArchitectureDefinition => ({
        version: "1.0",
        name: "test",
        project: { name: "test", root: tempDir },
        metadata: { type: "clean", language: "ts" },
        layers
    });

    describe("layer boundary enforcement", () => {
        it("should detect violation when layer imports disallowed dependency", () => {
            const arch = createArchitecture([
                { name: "domain", path: "src/domain" },
                { name: "infrastructure", path: "src/infrastructure", canImport: [] }
            ]);

            createTestFile("src/infrastructure/repo.ts", `
import { User } from "../domain/user";
            `);
            createTestFile("src/domain/user.ts", "export class User {}");

            const violations = analyzeDependencies(arch, {});

            expect(violations.length).toBeGreaterThan(0);
            const repoViolation = violations.find((v: ImportViolation) => v.file.includes("repo.ts"));
            expect(repoViolation).toBeDefined();
        });

        it("should allow imports when layer has permission", () => {
            const arch = createArchitecture([
                { name: "domain", path: "src/domain" },
                { name: "application", path: "src/application", canImport: ["domain"] }
            ]);

            createTestFile("src/application/use-case.ts", `
import { User } from "../domain/user";
export class CreateUser {}
            `);
            createTestFile("src/domain/user.ts", "export class User {}");

            const violations = analyzeDependencies(arch, {});

            const appViolations = violations.filter((v: ImportViolation) => v.file.includes("use-case.ts"));
            expect(appViolations).toHaveLength(0);
        });
    });
});
