import { Command } from "commander";
import chalk from "chalk";
import path from "path";
import fs from "fs";

// Core
import { initCommand } from "./cli/init";
import { interactiveCLI } from "./cli/interactive";
import { loadArchitecture, replacePlaceholders } from "./core/architecture/parser";
import { generateProject } from "./generators/generator";

// Advanced Analysis
import { analyzeDependencies, reportViolations } from "./analyzers/dependency";
import { enforceRules, reportFixSuggestions } from "./rules/engine";
import { generateGraph } from "./visualization/graph";
import { professionalGenerator } from "./generators/professional";

const program = new Command();

program
    .name("archforge")
    .description(chalk.blue.bold("🛡️  ArchForge X - Enterprise Architecture Engine"))
    .version("1.0.0");

// --- UTILS ---
const loadConfig = (configPath: string) => {
    if (!fs.existsSync(configPath)) {
        throw new Error(`Configuration file not found at ${configPath}. Run 'init' first.`);
    }
    let arch = loadArchitecture(configPath);
    return replacePlaceholders(arch);
};

// --- COMMANDS ---

program.addCommand(initCommand);

program
    .command("generate")
    .description("Scaffold a project based on architecture definition")
    .option("-c, --config <path>", "Path to yaml config", "archforge.yaml")
    .option("-m, --mode <mode>", "Generation mode: 'standard' or 'professional'", "professional")
    .action(async (options) => {
        try {
            console.log(chalk.cyan("🚀 Starting Generator..."));
            const arch = loadConfig(options.config);

            if (options.mode === "professional") {
                // Professional requires specific context, usually derived from Interactive or enriched YAML
                // For CLI non-interactive, we infer basic options or warn
                console.log(chalk.yellow("Note: Professional mode works best with 'interactive' command. Using config defaults."));
                await professionalGenerator(arch, {
                    language: (arch.metadata?.language as any) || "ts",
                    framework: (arch.metadata?.framework as any) || "express",
                    architecture: (arch.metadata?.type as any) || "clean",
                    modules: [],
                    projectName: arch.name || "generated-project"
                });
            } else {
                await generateProject(arch);
            }
        } catch (err: any) {
            console.error(chalk.red.bold("\n❌ Generation Failed:"), err.message);
            process.exit(1);
        }
    });

program
    .command("analyze")
    .description("Static analysis of dependency graph against rules")
    .option("-c, --config <path>", "Path to yaml config", "archforge.yaml")
    .option("--ignore-tests", "Exclude test files from analysis")
    .option("-o, --output <file>", "Export report to JSON/Markdown")
    .action((options) => {
        try {
            console.log(chalk.cyan("🔍 Analyzing Dependencies..."));
            const arch = loadConfig(options.config);

            const violations = analyzeDependencies(arch, {
                ignoreTests: options.ignoreTests,
                outputFile: options.output
            });

            reportViolations(violations, { outputFile: options.output });

            if (violations.some(v => v.severity === "error")) process.exit(1);
        } catch (err: any) {
            console.error(chalk.red.bold("\n❌ Analysis Error:"), err.message);
            process.exit(1);
        }
    });

program
    .command("audit") // Renamed from 'rules' to 'audit' for professional feel
    .description("Deep architectural audit with auto-fix suggestions")
    .option("-c, --config <path>", "Path to yaml config", "archforge.yaml")
    .option("-o, --output <file>", "Export audit results")
    .action((options) => {
        try {
            console.log(chalk.cyan("🛡️  Running Architectural Audit..."));
            const arch = loadConfig(options.config);
            const violations = analyzeDependencies(arch, { ignoreTests: true });
            const suggestions = enforceRules(violations);

            reportFixSuggestions(suggestions, options.output);
        } catch (err: any) {
            console.error(chalk.red.bold("\n❌ Audit Error:"), err.message);
        }
    });

program
    .command("visualize")
    .description("Generate visual dependency graph (SVG)")
    .option("-c, --config <path>", "Path to yaml config", "archforge.yaml")
    .option("-o, --output <file>", "Output file path", "architecture-graph.svg")
    .action(async (options) => {
        try {
            console.log(chalk.cyan("📊 Generating Visualization..."));
            const arch = loadConfig(options.config);
            const violations = analyzeDependencies(arch); // Visualize violations too
            await generateGraph(arch, violations, options.output);
        } catch (err: any) {
            console.error(chalk.red.bold("\n❌ Visualization Error:"), err.message);
        }
    });

program
    .command("interactive", { isDefault: true }) // Default command
    .description("Interactive Wizard (Recommended)")
    .action(async () => {
        await interactiveCLI();
    });

program.parse(process.argv);