import fs from "fs-extra";
import path from "path";
import ts from "typescript";
import chalk from "chalk";
import { ArchitectureDefinition, ArchitectureLayer } from "../core/architecture/model";

export interface ImportViolation {
    file: string;
    fromLayer: string;
    importedLayer: string;
    importPath: string;
    type: "forbidden" | "allowed";
    severity: "error" | "warning";
}

interface AnalyzeOptions {
    ignoreTests?: boolean;
    outputFile?: string;
    language?: "ts" | "js";
}

// --- LANGUAGE PARSERS ---

const parseImportsTS = (content: string, filePath: string): string[] => {
    const imports: string[] = [];
    const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);

    sourceFile.forEachChild((node) => {
        if (ts.isImportDeclaration(node) && node.moduleSpecifier) {
            const importPath = (node.moduleSpecifier as ts.StringLiteral).text;
            imports.push(importPath);
        }
        if (ts.isVariableStatement(node)) {
            const text = node.getText();
            const match = text.match(/require\(['"](.+)['"]\)/);
            if (match) imports.push(match[1]);
        }
    });
    return imports;
};

// --- CORE ANALYZER ---

export function analyzeDependencies(
    arch: ArchitectureDefinition,
    options: AnalyzeOptions = {}
): ImportViolation[] {
    const violations: ImportViolation[] = [];
    const projectRoot = path.resolve(arch.project.root || ".");

    function getLayerByPath(filePath: string): ArchitectureLayer | undefined {
        const absoluteFile = path.resolve(filePath);
        const sortedLayers = [...arch.layers].sort((a, b) => b.path.length - a.path.length);

        return sortedLayers.find((layer) => {
            const layerPath = path.resolve(projectRoot, layer.path);
            return absoluteFile.startsWith(layerPath);
        });
    }

    function resolveImportedLayer(
        currentFilePath: string,
        importPath: string
    ): ArchitectureLayer | undefined {
        let absoluteImportPath = "";

        if (importPath.startsWith(".")) {
            absoluteImportPath = path.resolve(path.dirname(currentFilePath), importPath);
        } else {
            // Check if the import string starts with any layer path (alias/absolute)
            for (const layer of arch.layers) {
                const normLayer = layer.path.replace(/\\/g, "/");
                const normImport = importPath.replace(/\\/g, "/");
                if (normImport.startsWith(normLayer)) {
                    return layer;
                }
            }
            return undefined;
        }

        return getLayerByPath(absoluteImportPath);
    }

    function scanFolder(folderPath: string) {
        const absoluteFolderPath = path.resolve(projectRoot, folderPath);
        if (!fs.existsSync(absoluteFolderPath)) return;

        const entries = fs.readdirSync(absoluteFolderPath);

        for (const entry of entries) {
            const fullPath = path.join(absoluteFolderPath, entry);
            const stat = fs.statSync(fullPath);

            if (stat.isDirectory()) {
                if (["node_modules", ".git", "dist"].includes(entry)) continue;
                scanFolder(fullPath);
            } else if (stat.isFile()) {
                if (options.ignoreTests && (entry.includes(".spec") || entry.includes(".test"))) continue;

                const ext = path.extname(entry);
                if ([".ts", ".js", ".tsx", ".jsx"].includes(ext)) {
                    checkFileImports(fullPath, ext);
                }
            }
        }
    }

    function checkFileImports(filePath: string, ext: string) {
        const currentLayer = getLayerByPath(filePath);
        if (!currentLayer) return;

        const content = fs.readFileSync(filePath, "utf-8");
        let imports: string[] = [];

        if ([".ts", ".tsx", ".js", ".jsx"].includes(ext)) imports = parseImportsTS(content, filePath);

        for (const importStr of imports) {
            const importedLayer = resolveImportedLayer(filePath, importStr);
            if (!importedLayer || importedLayer.name === currentLayer.name) continue;

            const canImport = currentLayer.canImport || currentLayer.allowedImports || [];

            if (!canImport.includes(importedLayer.name)) {
                violations.push({
                    file: path.relative(projectRoot, filePath),
                    fromLayer: currentLayer.name,
                    importedLayer: importedLayer.name,
                    importPath: importStr,
                    type: "forbidden",
                    severity: "error"
                });
            }
        }
    }

    arch.layers.forEach((layer) => scanFolder(layer.path));

    return violations;
}

export function reportViolations(
    violations: ImportViolation[],
    options: AnalyzeOptions = {}
) {
    if (violations.length === 0) {
        console.log(chalk.green("✅ No architectural violations found. Architecture is clean."));
        return;
    }

    console.log(chalk.red.bold(`❌ Found ${violations.length} Architecture Violations:`));

    const grouped = violations.reduce((acc, v) => {
        const key = `${v.fromLayer} -> ${v.importedLayer}`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(v);
        return acc;
    }, {} as Record<string, ImportViolation[]>);

    Object.keys(grouped).forEach(key => {
        const group = grouped[key];
        const v = group[0];
        const color = v.severity === "error" ? chalk.red : chalk.yellow;

        console.log(color.bold(`\n[${v.type.toUpperCase()}] ${v.fromLayer} depends on ${v.importedLayer}`));
        group.forEach(item => {
            console.log(chalk.gray(`   - ${item.file} imports '${item.importPath}'`));
        });
    });

    if (options.outputFile) {
        const absoluteOutput = path.resolve(options.outputFile);
        const ext = path.extname(absoluteOutput).toLowerCase();
        const content = ext === ".json" ? JSON.stringify(violations, null, 2) :
            violations.map(v => `[${v.severity.toUpperCase()}] ${v.fromLayer} -> ${v.importedLayer} in ${v.file}`).join("\n");
        fs.writeFileSync(absoluteOutput, content, "utf-8");
        console.log(chalk.blueBright(`\n📄 Detailed report saved to ${absoluteOutput}`));
    }
}