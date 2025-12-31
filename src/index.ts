import { Command } from "commander";
import chalk from "chalk";
import fs from "fs";
import { initCommand } from "./cli/init";
import { interactiveCLI } from "./cli/interactive";
import { syncCommand } from "./cli/commands/sync";
import { loadArchitecture } from "./core/architecture/parser";
import { generateProject, GeneratorOptions } from "./generators/generator";
import { analyzeDependencies, reportViolations } from "./analyzers/dependency";
import { enforceRules, reportFixSuggestions } from "./rules/engine";
import { generateGraph } from "./visualization/graph";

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
    return loadArchitecture(configPath);
};

// --- COMMANDS ---

program.addCommand(initCommand);

program
    .command("sync")
    .description("Sync architecture with archforge.yaml and validate structure")
    .action(async () => {
        await syncCommand();
    });

program
    .command("generate")
    .description("Scaffold a project based on architecture definition")
    .option("-c, --config <path>", "Path to yaml config", "archforge.yaml")
    .option("-m, --mode <mode>", "Generation mode: 'standard' or 'professional'", "professional")
    .action(async (options) => {
        try {
            console.log(chalk.cyan("🚀 Starting Generator..."));
            const arch = loadConfig(options.config);

            const genOptions: GeneratorOptions = {
                mode: options.mode as 'standard' | 'professional',
                language: arch.metadata.language,
                framework: arch.metadata.framework,
                modules: arch.metadata.modules,
                projectName: arch.project.name,
                orm: arch.metadata.orm,
                database: arch.metadata.database
            };

            await generateProject(arch, genOptions);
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
    .command("audit")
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
            const violations = analyzeDependencies(arch);
            await generateGraph(arch, violations, options.output);
        } catch (err: any) {
            console.error(chalk.red.bold("\n❌ Visualization Error:"), err.message);
        }
    });

program
    .command("interactive", { isDefault: true })
    .description("Interactive Wizard (Recommended)")
    .action(async () => {
        await interactiveCLI();
    });

program.parse(process.argv);