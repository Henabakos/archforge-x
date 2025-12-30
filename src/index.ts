import { Command } from "commander";
import { initCommand } from "./cli/init";
import chalk from "chalk";
import { loadArchitecture, replacePlaceholders } from "./core/architecture/parser";
import { analyzeDependencies, reportViolations } from "./analyzers/dependency";
import { enforceRules, reportFixSuggestions } from "./rules/engine";
import { generateProject } from "./generators/generator";
import path from "path";
import fs from "fs";
import { generateGraph } from "./visualization/graph";
import { interactiveCLI } from "./cli/interactive";

const program = new Command();


program
    .name("archforge")
    .description("Architecture intelligence & enforcement engine")
    .version("0.1.0");

program.addCommand(initCommand);

program
    .command("generate")
    .description("Generate project structure from architecture")
    .option(
        "-c, --config <path>",
        "Path to architecture YAML file",
        "src/core/architecture/example.yaml"
    )
    .action(async (options) => {
        try {
            let arch = loadArchitecture(options.config);
            arch = replacePlaceholders(arch);

            await generateProject(arch);
        } catch (err) {
            console.log(chalk.red.bold("❌ Error:"), (err as Error).message);
            process.exit(1);
        }
    });

program
    .command("analyze")
    .description("Analyze project dependencies and report violations")
    .option(
        "-c, --config <path>",
        "Path to architecture YAML file",
        "src/core/architecture/example.yaml"
    )
    .option("--ignore-tests", "Ignore .spec.ts test files")
    .option("-o, --output-file <file>", "Save report as JSON or Markdown")
    .action((options) => {
        try {
            let arch = loadArchitecture(options.config);
            arch = replacePlaceholders(arch);

            const violations = analyzeDependencies(arch, {
                ignoreTests: options.ignoreTests,
                outputFile: options.outputFile,
            });

            reportViolations(violations, {
                ignoreTests: options.ignoreTests,
                outputFile: options.outputFile,
            });
        } catch (err) {
            console.log(chalk.red.bold("❌ Error:"), (err as Error).message);
            process.exit(1);
        }
    });

program
    .command("rules")
    .description("Check architecture rules and get fix suggestions")
    .option(
        "-c, --config <path>",
        "Path to architecture YAML file",
        "src/core/architecture/example.yaml"
    )
    .option("--ignore-tests", "Ignore .spec.ts test files")
    .option("-o, --output-file <file>", "Save report as JSON or Markdown")
    .action((options) => {
        try {
            let arch = loadArchitecture(options.config);
            arch = replacePlaceholders(arch);

            const violations = analyzeDependencies(arch, {
                ignoreTests: options.ignoreTests,
                outputFile: options.outputFile,
            });

            const suggestions = enforceRules(violations);
            reportFixSuggestions(suggestions);


            if (options.outputFile) {
                const ext = path.extname(options.outputFile).toLowerCase();
                if (ext === ".json") {
                    fs.writeFileSync(options.outputFile, JSON.stringify(suggestions, null, 2), "utf-8");
                } else if (ext === ".md") {
                    const md = suggestions
                        .map(
                            (s) =>
                                `- **${s.violation.type.toUpperCase()}**: ${s.violation.fromLayer} -> ${s.violation.importedLayer} in \`${s.violation.file}\`\n  Suggestion: ${s.suggestion}`
                        )
                        .join("\n\n");
                    fs.writeFileSync(options.outputFile, `# Rule Engine Suggestions\n\n${md}`, "utf-8");
                }
                console.log(chalk.blueBright(`📄 Rule suggestions saved to ${options.outputFile}`));
            }

        } catch (err) {
            console.log(chalk.red.bold("❌ Error:"), (err as Error).message);
            process.exit(1);
        }
    });


program
    .command("visualize")
    .description("Visualize project architecture with dependency violations")
    .option(
        "-c, --config <path>",
        "Path to architecture YAML file",
        "src/core/architecture/example.yaml"
    )
    .option("--ignore-tests", "Ignore .spec.ts test files")
    .option("-o, --output-file <file>", "Save graph as SVG/PNG", "archgraph.svg")
    .action(async (options) => {
        try {
            let arch = loadArchitecture(options.config);
            arch = replacePlaceholders(arch);

            // Analyze dependencies first
            const violations = analyzeDependencies(arch, { ignoreTests: options.ignoreTests });

            // Generate graph highlighting violations
            await generateGraph(arch, violations, options.outputFile);
        } catch (err) {
            console.log(chalk.red.bold("❌ Error:"), (err as Error).message);
            process.exit(1);
        }
    });
program
    .command("interactive")
    .description("Run interactive CLI wizard for ArchForge X")
    .action(async () => {
        await interactiveCLI();
    });

program.parse(process.argv);
