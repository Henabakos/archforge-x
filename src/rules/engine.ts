import chalk from "chalk";
import { ImportViolation } from "../analyzers/dependency";
import fs from "fs";
import path from "path";

export interface FixSuggestion {
    violation: ImportViolation;
    suggestion: string;
}

export function enforceRules(violations: ImportViolation[]): FixSuggestion[] {
    const suggestions: FixSuggestion[] = [];

    for (const v of violations) {
        let suggestion = "";

        if (v.type === "forbidden") {
            suggestion = `Remove the import from ${v.fromLayer} to ${v.importedLayer}, or move the code to an allowed layer.`;
        } else if (v.type === "allowed") {
            suggestion = `Allowed import violation detected: Consider adjusting allowedImports for ${v.fromLayer}.`;
        }

        suggestions.push({ violation: v, suggestion });
    }

    return suggestions;
}

export function reportFixSuggestions(suggestions: FixSuggestion[], outputFile?: string) {
    if (suggestions.length === 0) {
        console.log(chalk.green("✅ All rules satisfied. No suggestions needed."));
        return;
    }

    console.log(chalk.blue.bold("💡 Fix Suggestions:"));
    for (const s of suggestions) {
        const v = s.violation;
        const typeColor = v.type === "forbidden" ? chalk.red : chalk.yellow;
        console.log(
            typeColor(
                `${v.type.toUpperCase()}: ${v.fromLayer} -> ${v.importedLayer} in ${v.file}`
            )
        );
        console.log(chalk.cyan(`   Suggestion: ${s.suggestion}\n`));
    }

    if (outputFile) {
        const ext = path.extname(outputFile).toLowerCase();
        if (ext === ".json") {
            fs.writeFileSync(outputFile, JSON.stringify(suggestions, null, 2), "utf-8");
        } else if (ext === ".md") {
            const md = suggestions
                .map(
                    (s) =>
                        `- **${s.violation.type.toUpperCase()}**: ${s.violation.fromLayer} -> ${s.violation.importedLayer} in \`${s.violation.file}\`\n  Suggestion: ${s.suggestion}`
                )
                .join("\n\n");
            fs.writeFileSync(outputFile, `# Rule Engine Suggestions\n\n${md}`, "utf-8");
        }
        console.log(chalk.blueBright(`📄 Rule suggestions saved to ${outputFile}`));
    }
}
