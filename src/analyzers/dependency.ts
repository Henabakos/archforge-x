import fs from "fs";
import path from "path";
import ts from "typescript";
import chalk from "chalk";
import { ArchitectureDefinition, ArchitectureLayer } from "../core/architecture/model";

export interface ImportViolation {
    file: string;
    fromLayer: string;
    importedLayer: string;
    importPath: string; // Added for context
    type: "forbidden" | "allowed";
    severity: "error" | "warning"; // Added severity
}

interface AnalyzeOptions {
    ignoreTests?: boolean;
    outputFile?: string;
    language?: "ts" | "js" | "py" | "go"; // Auto-detect usually, but overrideable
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
        // Handle require() for JS
        if (ts.isVariableStatement(node)) {
            // simplified detection for require
            const text = node.getText();
            const match = text.match(/require\(['"](.+)['"]\)/);
            if (match) imports.push(match[1]);
        }
    });
    return imports;
};

const parseImportsPython = (content: string): string[] => {
    const imports: string[] = [];
    const lines = content.split("\n");
    for (const line of lines) {
        const trimmed = line.trim();
        // from x.y import z
        const fromMatch = trimmed.match(/^from\s+([\w\.]+)\s+import/);
        if (fromMatch) imports.push(fromMatch[1].replace(/\./g, "/"));

        // import x.y
        const importMatch = trimmed.match(/^import\s+([\w\.]+)/);
        if (importMatch) imports.push(importMatch[1].replace(/\./g, "/"));
    }
    return imports;
};

const parseImportsGo = (content: string): string[] => {
    const imports: string[] = [];
    // Single line: import "fmt"
    const singleMatch = content.matchAll(/import\s+"(.+)"/g);
    for (const m of singleMatch) imports.push(m[1]);

    // Multi line: import ( ... )
    const multiBlock = content.match(/import\s+\(([\s\S]*?)\)/);
    if (multiBlock) {
        const lines = multiBlock[1].split("\n");
        for (const line of lines) {
            const clean = line.trim().replace(/"/g, "");
            if (clean) imports.push(clean);
        }
    }
    return imports;
};

// --- CORE ANALYZER ---

export function analyzeDependencies(
    arch: ArchitectureDefinition,
    options: AnalyzeOptions = {}
): ImportViolation[] {
    const violations: ImportViolation[] = [];

    function getLayerByPath(filePath: string): ArchitectureLayer | undefined {
        const absoluteFile = path.resolve(filePath);
        // Sort layers by length desc to match most specific path first (e.g. src/core/domain vs src/core)
        const sortedLayers = [...arch.layers].sort((a, b) => b.path.length - a.path.length);

        return sortedLayers.find((layer) => {
            const layerPath = path.resolve(layer.path);
            return absoluteFile.startsWith(layerPath);
        });
    }

    // Heuristic to determine layer from an import string
    // This is tricky because "import ../domain/user" (TS) differs from "from app.core import domain" (Py)
    function resolveImportedLayer(
        currentFilePath: string,
        importPath: string
    ): ArchitectureLayer | undefined {
        let absoluteImportPath = "";

        if (importPath.startsWith(".")) {
            // Relative import
            absoluteImportPath = path.resolve(path.dirname(currentFilePath), importPath);
        } else {
            // Alias or Absolute (e.g., "src/domain" or "github.com/pkg")
            // We iterate all layers to see if the import string matches a layer's root identifier
            // This requires the architecture definition to be robust.
            // For this advanced version, we check if the importPath *includes* the layer path string
            for (const layer of arch.layers) {
                // Normalize slashes
                const normLayer = layer.path.replace(/\\/g, "/");
                const normImport = importPath.replace(/\\/g, "/");
                if (normImport.includes(normLayer)) {
                    return layer;
                }
            }
            return undefined; // External library or unknown
        }

        return getLayerByPath(absoluteImportPath);
    }

    function scanFolder(folderPath: string) {
        if (!fs.existsSync(folderPath)) return;
        const entries = fs.readdirSync(folderPath);

        for (const entry of entries) {
            const fullPath = path.join(folderPath, entry);
            const stat = fs.statSync(fullPath);

            if (stat.isDirectory()) {
                if (entry === "node_modules" || entry === "__pycache__" || entry === ".git") continue;
                scanFolder(fullPath);
            } else if (stat.isFile()) {
                // Filter by extension
                if (options.ignoreTests && (entry.includes(".spec") || entry.includes("_test"))) continue;

                const ext = path.extname(entry);
                if ([".ts", ".js", ".py", ".go", ".tsx", ".jsx"].includes(ext)) {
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

        if (ext === ".ts" || ext === ".tsx" || ext === ".js" || ext === ".jsx") imports = parseImportsTS(content, filePath);
        else if (ext === ".py") imports = parseImportsPython(content);
        else if (ext === ".go") imports = parseImportsGo(content);

        for (const importStr of imports) {
            const importedLayer = resolveImportedLayer(filePath, importStr);
            if (!importedLayer || importedLayer.name === currentLayer.name) continue;

            // Rule 1: Forbidden
            if (currentLayer.forbiddenImports?.includes(importedLayer.name)) {
                violations.push({
                    file: path.relative(process.cwd(), filePath),
                    fromLayer: currentLayer.name,
                    importedLayer: importedLayer.name,
                    importPath: importStr,
                    type: "forbidden",
                    severity: "error"
                });
            }

            // Rule 2: Allowed (Strict Mode)
            // If allowedImports is defined, ONLY those are allowed.
            if (currentLayer.allowedImports && !currentLayer.allowedImports.includes(importedLayer.name)) {
                violations.push({
                    file: path.relative(process.cwd(), filePath),
                    fromLayer: currentLayer.name,
                    importedLayer: importedLayer.name,
                    importPath: importStr,
                    type: "allowed",
                    severity: "warning" // Strictly enforcing strict mode usually warrants an error, but warning for existing projects
                });
            }
        }
    }

    // Start scanning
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

    // Group by Layer for cleaner output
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

    // Save report logic...
    if (options.outputFile) {
        const ext = path.extname(options.outputFile).toLowerCase();
        const content = ext === ".json" ? JSON.stringify(violations, null, 2) :
            violations.map(v => `[${v.severity.toUpperCase()}] ${v.fromLayer} -> ${v.importedLayer} in ${v.file}`).join("\n");
        fs.writeFileSync(options.outputFile, content, "utf-8");
        console.log(chalk.blueBright(`\n📄 Detailed report saved to ${options.outputFile}`));
    }
}