import { Command } from "commander";
import chalk from "chalk";
import fs from "fs";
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

program
    .command("init")
    .description("Initialize a new project with interactive wizard (Recommended)")
    .action(async () => {
        await interactiveCLI();
    });

program
    .command("sync")
    .description("Synchronize architecture with archforge.yaml and validate structure")
    .action(async () => {
        await syncCommand();
    });

program
    .command("generate")
    .alias("create")
    .description("Scaffold a project or module based on architecture definition")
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
    .command("validate")
    .alias("check")
    .description("Validate project structure and dependencies against rules")
    .option("-c, --config <path>", "Path to yaml config", "archforge.yaml")
    .option("--ignore-tests", "Exclude test files from analysis")
    .option("-o, --output <file>", "Export report to JSON/Markdown")
    .action((options) => {
        try {
            console.log(chalk.cyan("🔍 Validating Architecture..."));
            const arch = loadConfig(options.config);

            const violations = analyzeDependencies(arch, {
                ignoreTests: options.ignoreTests,
                outputFile: options.output
            });

            reportViolations(violations, { outputFile: options.output });

            if (violations.some(v => v.severity === "error")) process.exit(1);
        } catch (err: any) {
            console.error(chalk.red.bold("\n❌ Validation Error:"), err.message);
            process.exit(1);
        }
    });

program
    .command("audit")
    .description("Perform a deep architectural audit with auto-fix suggestions")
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
    .command("graph")
    .alias("visualize")
    .description("Generate a visual dependency graph (SVG)")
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

// Set default command to init
program.action(async () => {
    await interactiveCLI();
});

program.parse(process.argv);