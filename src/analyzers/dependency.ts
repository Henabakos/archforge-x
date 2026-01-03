import fs from "fs-extra";
import path from "path";
import ts from "typescript";
import chalk from "chalk";
import { ArchitectureDefinition, ArchitectureLayer } from "../core/architecture/model";
import { minimatch } from "minimatch";

// Ignore comment patterns
const IGNORE_FILE_PATTERN = /@archforge-ignore-file/;
const IGNORE_LINE_PATTERN = /@archforge-ignore-line/;
const IGNORE_NEXT_LINE_PATTERN = /@archforge-ignore-next-line/;

export interface ImportViolation {
    file: string;
    line?: number;
    column?: number;
    fromLayer: string;
    importedLayer: string;
    importPath: string;
    type: "forbidden" | "allowed" | "forbidden-package" | "file-location";
    severity: "error" | "warning" | "info";
    message?: string;
    ignored?: boolean;
    ignoreReason?: string;
}

interface AnalyzeOptions {
    ignoreTests?: boolean;
    outputFile?: string;
    language?: "ts" | "js";
    includeIgnored?: boolean;  // Include ignored violations in report
}

interface ParsedImport {
    path: string;
    line: number;
    column: number;
}

// --- LANGUAGE PARSERS ---

const parseImportsTS = (content: string, filePath: string): ParsedImport[] => {
    const imports: ParsedImport[] = [];
    const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);

    sourceFile.forEachChild((node) => {
        if (ts.isImportDeclaration(node) && node.moduleSpecifier) {
            const importPath = (node.moduleSpecifier as ts.StringLiteral).text;
            const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
            imports.push({
                path: importPath,
                line: line + 1,  // Convert to 1-based
                column: character + 1
            });
        }
        if (ts.isVariableStatement(node)) {
            const text = node.getText();
            const match = text.match(/require\(['"](.+)['"]\)/);
            if (match) {
                const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
                imports.push({
                    path: match[1],
                    line: line + 1,
                    column: character + 1
                });
            }
        }
    });
    return imports;
};

/**
 * Check if a file should be completely ignored
 */
function shouldIgnoreFile(content: string, filePath: string, arch: ArchitectureDefinition): { ignored: boolean; reason?: string } {
    // Check for @archforge-ignore-file comment
    if (IGNORE_FILE_PATTERN.test(content)) {
        const match = content.match(/@archforge-ignore-file(?:\s*:\s*(.+))?/);
        return { ignored: true, reason: match?.[1]?.trim() || 'File-level ignore' };
    }

    // Check against config ignore patterns
    if (arch.ignore?.files?.includes(filePath)) {
        return { ignored: true, reason: 'Listed in ignore.files' };
    }

    if (arch.ignore?.patterns) {
        for (const pattern of arch.ignore.patterns) {
            if (minimatch(filePath, pattern)) {
                return { ignored: true, reason: `Matches ignore pattern: ${pattern}` };
            }
        }
    }

    return { ignored: false };
}

/**
 * Check if a specific line should be ignored
 */
function shouldIgnoreLine(lines: string[], lineNumber: number): { ignored: boolean; reason?: string } {
    const lineIndex = lineNumber - 1;
    const currentLine = lines[lineIndex] || '';
    const previousLine = lines[lineIndex - 1] || '';

    // Check current line for inline ignore
    if (IGNORE_LINE_PATTERN.test(currentLine)) {
        const match = currentLine.match(/@archforge-ignore-line(?:\s*:\s*(.+))?/);
        return { ignored: true, reason: match?.[1]?.trim() || 'Inline ignore' };
    }

    // Check previous line for next-line ignore
    if (IGNORE_NEXT_LINE_PATTERN.test(previousLine)) {
        const match = previousLine.match(/@archforge-ignore-next-line(?:\s*:\s*(.+))?/);
        return { ignored: true, reason: match?.[1]?.trim() || 'Next-line ignore' };
    }

    return { ignored: false };
}

// --- CORE ANALYZER ---

export function analyzeDependencies(
    arch: ArchitectureDefinition,
    options: AnalyzeOptions = {}
): ImportViolation[] {
    const violations: ImportViolation[] = [];
    const projectRoot = path.resolve(arch.project.root || ".");
    const forbiddenPackages = arch.rules?.imports?.forbiddenPackages || [];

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
        const relativeFilePath = path.relative(projectRoot, filePath);
        const lines = content.split('\n');

        // Check if entire file should be ignored
        const fileIgnore = shouldIgnoreFile(content, relativeFilePath, arch);
        if (fileIgnore.ignored && !options.includeIgnored) {
            return;
        }

        let imports: ParsedImport[] = [];
        if ([".ts", ".tsx", ".js", ".jsx"].includes(ext)) {
            imports = parseImportsTS(content, filePath);
        }

        for (const importInfo of imports) {
            // Check for line-level ignore
            const lineIgnore = shouldIgnoreLine(lines, importInfo.line);
            const isIgnored = fileIgnore.ignored || lineIgnore.ignored;
            const ignoreReason = fileIgnore.reason || lineIgnore.reason;

            // Check forbidden packages first
            const packageName = importInfo.path.split('/')[0];
            const forbiddenPkg = forbiddenPackages.find(fp =>
                fp.name === packageName || importInfo.path.startsWith(fp.name)
            );

            if (forbiddenPkg) {
                const violation: ImportViolation = {
                    file: relativeFilePath,
                    line: importInfo.line,
                    column: importInfo.column,
                    fromLayer: currentLayer.name,
                    importedLayer: packageName,
                    importPath: importInfo.path,
                    type: "forbidden-package",
                    severity: forbiddenPkg.severity || "error",
                    message: forbiddenPkg.message || `Package '${packageName}' is forbidden`,
                    ignored: isIgnored,
                    ignoreReason
                };

                if (!isIgnored || options.includeIgnored) {
                    violations.push(violation);
                }
                continue;
            }

            // Check layer violations
            const importedLayer = resolveImportedLayer(filePath, importInfo.path);
            if (!importedLayer || importedLayer.name === currentLayer.name) continue;

            const canImport = currentLayer.canImport || currentLayer.allowedImports || [];

            if (!canImport.includes(importedLayer.name)) {
                const violation: ImportViolation = {
                    file: relativeFilePath,
                    line: importInfo.line,
                    column: importInfo.column,
                    fromLayer: currentLayer.name,
                    importedLayer: importedLayer.name,
                    importPath: importInfo.path,
                    type: "forbidden",
                    severity: "error",
                    ignored: isIgnored,
                    ignoreReason
                };

                if (!isIgnored || options.includeIgnored) {
                    violations.push(violation);
                }
            }
        }
    }

    // Check file location rules
    function checkFileLocations() {
        const locationRules = arch.rules?.fileLocations || [];
        if (locationRules.length === 0) return;

        function scanForLocationViolations(folderPath: string) {
            const absoluteFolderPath = path.resolve(projectRoot, folderPath);
            if (!fs.existsSync(absoluteFolderPath)) return;

            const entries = fs.readdirSync(absoluteFolderPath);

            for (const entry of entries) {
                const fullPath = path.join(absoluteFolderPath, entry);
                const stat = fs.statSync(fullPath);

                if (stat.isDirectory()) {
                    if (["node_modules", ".git", "dist"].includes(entry)) continue;
                    scanForLocationViolations(fullPath);
                } else if (stat.isFile()) {
                    const relativeFilePath = path.relative(projectRoot, fullPath);

                    for (const rule of locationRules) {
                        if (minimatch(entry, rule.pattern) || minimatch(relativeFilePath, rule.pattern)) {
                            const isInAllowedPath = rule.allowedPaths.some(allowedPath =>
                                minimatch(relativeFilePath, allowedPath)
                            );

                            if (!isInAllowedPath) {
                                const content = fs.readFileSync(fullPath, "utf-8");
                                const fileIgnore = shouldIgnoreFile(content, relativeFilePath, arch);

                                if (!fileIgnore.ignored || options.includeIgnored) {
                                    violations.push({
                                        file: relativeFilePath,
                                        fromLayer: "unknown",
                                        importedLayer: "N/A",
                                        importPath: "N/A",
                                        type: "file-location",
                                        severity: rule.severity,
                                        message: rule.message || `File '${entry}' is not in an allowed location. Expected: ${rule.allowedPaths.join(' or ')}`,
                                        ignored: fileIgnore.ignored,
                                        ignoreReason: fileIgnore.reason
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }

        scanForLocationViolations("src");
    }

    arch.layers.forEach((layer) => scanFolder(layer.path));
    checkFileLocations();

    // Sort violations: errors first, then by file
    return violations.sort((a, b) => {
        if (a.ignored !== b.ignored) return a.ignored ? 1 : -1;
        if (a.severity !== b.severity) {
            const severityOrder = { error: 0, warning: 1, info: 2 };
            return severityOrder[a.severity] - severityOrder[b.severity];
        }
        return a.file.localeCompare(b.file);
    });
}

export function reportViolations(
    violations: ImportViolation[],
    options: AnalyzeOptions = {}
) {
    const activeViolations = violations.filter(v => !v.ignored);
    const ignoredViolations = violations.filter(v => v.ignored);

    if (activeViolations.length === 0) {
        console.log(chalk.green("✅ No architectural violations found. Architecture is clean."));
        if (ignoredViolations.length > 0) {
            console.log(chalk.gray(`   (${ignoredViolations.length} violation(s) ignored via @archforge-ignore)`));
        }
        return;
    }

    console.log(chalk.red.bold(`\n❌ Found ${activeViolations.length} Architecture Violation(s):`));

    const grouped = activeViolations.reduce((acc, v) => {
        const key = v.type === "forbidden-package"
            ? `forbidden-package:${v.importedLayer}`
            : v.type === "file-location"
                ? `file-location`
                : `${v.fromLayer} -> ${v.importedLayer}`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(v);
        return acc;
    }, {} as Record<string, ImportViolation[]>);

    Object.keys(grouped).forEach(key => {
        const group = grouped[key];
        const v = group[0];
        const color = v.severity === "error" ? chalk.red : v.severity === "warning" ? chalk.yellow : chalk.blue;
        const icon = v.severity === "error" ? "❌" : v.severity === "warning" ? "⚠️" : "ℹ️";

        if (v.type === "forbidden-package") {
            console.log(color.bold(`\n${icon} [FORBIDDEN PACKAGE] ${v.importedLayer}`));
        } else if (v.type === "file-location") {
            console.log(color.bold(`\n${icon} [FILE LOCATION] Misplaced files`));
        } else {
            console.log(color.bold(`\n${icon} [${v.type.toUpperCase()}] ${v.fromLayer} depends on ${v.importedLayer}`));
        }

        group.forEach(item => {
            const location = item.line ? `:${item.line}:${item.column || 1}` : '';
            console.log(chalk.gray(`   • ${item.file}${location}`));
            if (item.message) {
                console.log(chalk.gray(`     ${item.message}`));
            } else {
                console.log(chalk.gray(`     imports '${item.importPath}'`));
            }
        });
    });

    if (ignoredViolations.length > 0) {
        console.log(chalk.gray(`\n📝 ${ignoredViolations.length} violation(s) ignored via @archforge-ignore`));
    }

    if (options.outputFile) {
        const absoluteOutput = path.resolve(options.outputFile);
        const ext = path.extname(absoluteOutput).toLowerCase();
        const content = ext === ".json" ? JSON.stringify(violations, null, 2) :
            violations.map(v => {
                const status = v.ignored ? '[IGNORED] ' : '';
                const location = v.line ? `:${v.line}` : '';
                return `${status}[${v.severity.toUpperCase()}] ${v.fromLayer} -> ${v.importedLayer} in ${v.file}${location}`;
            }).join("\n");
        fs.writeFileSync(absoluteOutput, content, "utf-8");
        console.log(chalk.blueBright(`\n📄 Detailed report saved to ${absoluteOutput}`));
    }
}