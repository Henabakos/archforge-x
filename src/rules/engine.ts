import chalk from "chalk";
import { ImportViolation } from "../analyzers/dependency";
import fs from "fs-extra";
import path from "path";

export interface FixSuggestion {
    violation: ImportViolation;
    suggestion: string;
    principle: string;
    codeExample?: string;
    docsLink?: string;
}

/**
 * Architecture principle patterns for intelligent suggestions
 */
const ARCHITECTURE_PATTERNS = {
    // Domain -> Infrastructure violations
    domainToInfra: {
        check: (from: string, to: string) =>
            from.toLowerCase().includes("domain") &&
            (to.toLowerCase().includes("infrastructure") || to.toLowerCase().includes("infra")),
        suggestion: (v: ImportViolation) =>
            `Domain layer must not depend on Infrastructure. Use **Dependency Inversion Principle (DIP)**:\n` +
            `   1. Define an interface in Domain (e.g., IUserRepository)\n` +
            `   2. Implement the interface in Infrastructure\n` +
            `   3. Inject the implementation via constructor`,
        principle: "DIP (Dependency Inversion)",
        codeExample: `// In domain/repositories/IUserRepository.ts
export interface IUserRepository {
    findById(id: string): Promise<User | null>;
    save(user: User): Promise<User>;
}

// In infrastructure/repositories/UserRepository.ts
import { IUserRepository } from '../../domain/repositories/IUserRepository';

export class UserRepository implements IUserRepository {
    // Implementation here
}`,
        docsLink: "https://en.wikipedia.org/wiki/Dependency_inversion_principle"
    },

    // Domain -> Presentation violations
    domainToPresentation: {
        check: (from: string, to: string) =>
            from.toLowerCase().includes("domain") &&
            (to.toLowerCase().includes("presentation") ||
                to.toLowerCase().includes("controller") ||
                to.toLowerCase().includes("interface")),
        suggestion: (v: ImportViolation) =>
            `Domain logic must be agnostic of UI/API concerns.\n` +
            `   - Move HTTP-specific logic to the Controller layer\n` +
            `   - Domain should only contain business rules and entities`,
        principle: "Separation of Concerns",
        docsLink: "https://en.wikipedia.org/wiki/Separation_of_concerns"
    },

    // Application -> Presentation violations
    applicationToPresentation: {
        check: (from: string, to: string) =>
            from.toLowerCase().includes("application") &&
            (to.toLowerCase().includes("presentation") || to.toLowerCase().includes("controller")),
        suggestion: (v: ImportViolation) =>
            `Application layer should not depend on Presentation.\n` +
            `   - Use Cases should return domain objects or DTOs\n` +
            `   - Controllers should call Use Cases, not the other way around`,
        principle: "Clean Architecture - Use Cases",
        docsLink: "https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html"
    },

    // Infrastructure -> Domain violations (when strict)
    infraToDomain: {
        check: (from: string, to: string) =>
            (from.toLowerCase().includes("infrastructure") || from.toLowerCase().includes("infra")) &&
            from.toLowerCase().includes("domain"),
        suggestion: (v: ImportViolation) =>
            `Infrastructure importing Domain is allowed in most architectures.\n` +
            `   If this is flagged as a violation, check your canImport configuration.\n` +
            `   Infrastructure typically CAN import Domain to implement interfaces.`,
        principle: "Explicit Dependencies"
    },

    // Forbidden package
    forbiddenPackage: {
        check: (v: ImportViolation) => v.type === "forbidden-package",
        suggestion: (v: ImportViolation) =>
            v.message || `Package '${v.importedLayer}' is not allowed.\n` +
            `   Check the 'rules.imports.forbiddenPackages' in your archforge config for alternatives.`,
        principle: "Package Policy"
    },

    // File location
    fileLocation: {
        check: (v: ImportViolation) => v.type === "file-location",
        suggestion: (v: ImportViolation) =>
            v.message || `File is not in the expected location.\n` +
            `   Move the file to one of the allowed paths specified in your config.`,
        principle: "File Organization"
    },

    // Default fallback
    default: {
        suggestion: (v: ImportViolation) =>
            `Layer '${v.fromLayer}' cannot import from '${v.importedLayer}'.\n` +
            `   Options:\n` +
            `   1. Move the required code to '${v.fromLayer}' layer\n` +
            `   2. Create a 'shared' or 'common' layer both can import\n` +
            `   3. If intentional, add '${v.importedLayer}' to canImport in archforge config`,
        principle: "Strict Layering"
    }
};

export function enforceRules(violations: ImportViolation[]): FixSuggestion[] {
    const suggestions: FixSuggestion[] = [];

    // Filter out ignored violations
    const activeViolations = violations.filter(v => !v.ignored);

    for (const v of activeViolations) {
        let suggestion = "";
        let principle = "";
        let codeExample: string | undefined;
        let docsLink: string | undefined;

        // Check special types first
        if (v.type === "forbidden-package") {
            const pattern = ARCHITECTURE_PATTERNS.forbiddenPackage;
            suggestion = pattern.suggestion(v);
            principle = pattern.principle;
        } else if (v.type === "file-location") {
            const pattern = ARCHITECTURE_PATTERNS.fileLocation;
            suggestion = pattern.suggestion(v);
            principle = pattern.principle;
        }
        // Then check layer patterns
        else if (ARCHITECTURE_PATTERNS.domainToInfra.check(v.fromLayer, v.importedLayer)) {
            const pattern = ARCHITECTURE_PATTERNS.domainToInfra;
            suggestion = pattern.suggestion(v);
            principle = pattern.principle;
            codeExample = pattern.codeExample;
            docsLink = pattern.docsLink;
        } else if (ARCHITECTURE_PATTERNS.domainToPresentation.check(v.fromLayer, v.importedLayer)) {
            const pattern = ARCHITECTURE_PATTERNS.domainToPresentation;
            suggestion = pattern.suggestion(v);
            principle = pattern.principle;
            docsLink = pattern.docsLink;
        } else if (ARCHITECTURE_PATTERNS.applicationToPresentation.check(v.fromLayer, v.importedLayer)) {
            const pattern = ARCHITECTURE_PATTERNS.applicationToPresentation;
            suggestion = pattern.suggestion(v);
            principle = pattern.principle;
            docsLink = pattern.docsLink;
        } else {
            // Default fallback
            const pattern = ARCHITECTURE_PATTERNS.default;
            suggestion = pattern.suggestion(v);
            principle = pattern.principle;
        }

        suggestions.push({ violation: v, suggestion, principle, codeExample, docsLink });
    }

    return suggestions;
}

export function reportFixSuggestions(suggestions: FixSuggestion[], outputFile?: string) {
    if (suggestions.length === 0) {
        console.log(chalk.green("✅ No actionable suggestions. Architecture complies with rules."));
        return;
    }

    console.log(chalk.blue.bold(`\n💡 Intelligent Fix Suggestions (${suggestions.length}):\n`));

    const grouped = suggestions.reduce((acc, s) => {
        if (!acc[s.principle]) acc[s.principle] = [];
        acc[s.principle].push(s);
        return acc;
    }, {} as Record<string, FixSuggestion[]>);

    for (const [principle, items] of Object.entries(grouped)) {
        console.log(chalk.magenta.bold(`📐 Principle: ${principle}`));
        if (items[0].docsLink) {
            console.log(chalk.gray(`   📚 Learn more: ${items[0].docsLink}`));
        }
        console.log();

        items.forEach((s, idx) => {
            const v = s.violation;
            const location = v.line ? `:${v.line}:${v.column || 1}` : '';
            console.log(chalk.white(`   ${idx + 1}. ${v.file}${location}`));
            console.log(chalk.red(`      ❌ ${v.fromLayer} → ${v.importedLayer}`));
            console.log(chalk.green(`      ✅ ${s.suggestion.split('\n')[0]}`));

            // Show additional suggestion lines
            const additionalLines = s.suggestion.split('\n').slice(1);
            additionalLines.forEach(line => {
                console.log(chalk.gray(`         ${line}`));
            });

            console.log();
        });

        // Show code example for the first item if available
        if (items[0].codeExample) {
            console.log(chalk.cyan.bold(`   💻 Example Fix:`));
            console.log(chalk.gray('   ' + items[0].codeExample.split('\n').join('\n   ')));
            console.log();
        }
    }

    // Summary
    const errorCount = suggestions.filter(s => s.violation.severity === 'error').length;
    const warningCount = suggestions.filter(s => s.violation.severity === 'warning').length;

    console.log(chalk.bold(`\n📊 Summary: ${errorCount} error(s), ${warningCount} warning(s)`));

    if (errorCount > 0) {
        console.log(chalk.yellow(`\n💡 Tip: Fix errors first. Warnings can be addressed later or ignored with @archforge-ignore-line`));
    }

    if (outputFile) {
        const absoluteOutput = path.resolve(outputFile);
        const ext = path.extname(absoluteOutput).toLowerCase();
        let content = "";

        if (ext === ".json") {
            content = JSON.stringify(suggestions, null, 2);
        } else {
            // Markdown Report
            content = `# Architectural Review Report\n\n`;
            content += `Generated by ArchForge X on ${new Date().toISOString()}\n\n`;
            content += `## Summary\n\n`;
            content += `- **Total Issues**: ${suggestions.length}\n`;
            content += `- **Errors**: ${errorCount}\n`;
            content += `- **Warnings**: ${warningCount}\n\n`;
            content += `---\n\n`;

            for (const [principle, items] of Object.entries(grouped)) {
                content += `## ${principle}\n\n`;
                if (items[0].docsLink) {
                    content += `📚 [Learn more](${items[0].docsLink})\n\n`;
                }

                items.forEach(s => {
                    const v = s.violation;
                    const location = v.line ? `:${v.line}` : '';
                    content += `### \`${v.file}${location}\`\n\n`;
                    content += `**Violation**: \`${v.fromLayer}\` → \`${v.importedLayer}\`\n\n`;
                    content += `**Severity**: ${v.severity}\n\n`;
                    content += `**Suggestion**: ${s.suggestion}\n\n`;
                    if (s.codeExample) {
                        content += `**Example Fix**:\n\`\`\`typescript\n${s.codeExample}\n\`\`\`\n\n`;
                    }
                    content += `---\n\n`;
                });
            }
        }

        fs.writeFileSync(absoluteOutput, content, "utf-8");
        console.log(chalk.blueBright(`\n📘 Report saved to ${absoluteOutput}`));
    }
}