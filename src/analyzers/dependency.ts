import fs from "fs";
import path from "path";
import ts from "typescript";
import chalk from "chalk";
import { ArchitectureDefinition, ArchitectureLayer } from "../core/architecture/model";

export interface ImportViolation {
    file: string;
    fromLayer: string;
    importedLayer: string;
    type: "forbidden" | "allowed";
}

interface AnalyzeOptions {
    ignoreTests?: boolean;
    outputFile?: string;
}

export function analyzeDependencies(
    arch: ArchitectureDefinition,
    options: AnalyzeOptions = {}
): ImportViolation[] {
    const violations: ImportViolation[] = [];

    function getLayerByPath(filePath: string): ArchitectureLayer | undefined {
        const absoluteFile = path.resolve(filePath);
        return arch.layers.find((layer) =>
            absoluteFile.startsWith(path.resolve(layer.path))
        );
    }

    function scanFolder(folderPath: string) {
        if (!fs.existsSync(folderPath)) return;
        const entries = fs.readdirSync(folderPath);

        for (const entry of entries) {
            const fullPath = path.join(folderPath, entry);

            // Skip test files if flag is set
            if (options.ignoreTests && fullPath.endsWith(".spec.ts")) continue;

            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
                scanFolder(fullPath); // Recursive scan
            } else if (stat.isFile() && fullPath.endsWith(".ts")) {
                checkFileImports(fullPath);
            }
        }
    }

    function checkFileImports(filePath: string) {
        const layer = getLayerByPath(filePath);
        if (!layer) return;

        const content = fs.readFileSync(filePath, "utf-8");
        const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.ESNext, true);

        sourceFile.forEachChild((node) => {
            if (ts.isImportDeclaration(node)) {
                let importPath = (node.moduleSpecifier as ts.StringLiteral).text;

                // Resolve relative imports
                if (importPath.startsWith(".")) {
                    importPath = path.resolve(path.dirname(filePath), importPath) + ".ts";
                }

                const importedLayer = getLayerByPath(importPath);
                if (!importedLayer) return;

                // Check allowedImports / forbiddenImports
                if (
                    layer.allowedImports &&
                    !layer.allowedImports.includes(importedLayer.name)
                ) {
                    violations.push({
                        file: filePath,
                        fromLayer: layer.name,
                        importedLayer: importedLayer.name,
                        type: "allowed",
                    });
                }

                if (
                    layer.forbiddenImports &&
                    layer.forbiddenImports.includes(importedLayer.name)
                ) {
                    violations.push({
                        file: filePath,
                        fromLayer: layer.name,
                        importedLayer: importedLayer.name,
                        type: "forbidden",
                    });
                }
            }
        });
    }

    // Start scanning all layers recursively
    arch.layers.forEach((layer) => scanFolder(layer.path));

    return violations;
}

export function reportViolations(
    violations: ImportViolation[],
    options: AnalyzeOptions = {}
) {
    if (violations.length === 0) {
        console.log(chalk.green("✅ No dependency violations found."));
        return;
    }

    console.log(chalk.red.bold("❌ Dependency Violations:"));
    for (const v of violations) {
        const typeColor = v.type === "forbidden" ? chalk.red : chalk.yellow;
        console.log(
            typeColor(
                `${v.type.toUpperCase()}: ${v.fromLayer} -> ${v.importedLayer} in ${v.file}`
            )
        );
    }

    // Optional JSON/Markdown output
    if (options.outputFile) {
        const ext = path.extname(options.outputFile).toLowerCase();
        if (ext === ".json") {
            fs.writeFileSync(options.outputFile, JSON.stringify(violations, null, 2), "utf-8");
        } else if (ext === ".md") {
            const md = violations
                .map(
                    (v) =>
                        `- **${v.type.toUpperCase()}**: ${v.fromLayer} -> ${v.importedLayer} in \`${v.file}\``
                )
                .join("\n");
            fs.writeFileSync(options.outputFile, `# Dependency Violations\n\n${md}`, "utf-8");
        }
        console.log(chalk.blueBright(`📄 Report saved to ${options.outputFile}`));
    }
}
