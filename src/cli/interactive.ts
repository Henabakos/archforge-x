import prompts from "prompts";
import chalk from "chalk";
import { loadArchitecture, replacePlaceholders } from "../core/architecture/parser";
import { generateProject } from "../generators/generator";
import { analyzeDependencies, ImportViolation, reportViolations } from "../analyzers/dependency";
import { enforceRules, reportFixSuggestions } from "../rules/engine";
import { generateGraph } from "../visualization/graph";

export async function interactiveCLI() {
    console.log(chalk.blue.bold("🚀 Welcome to ArchForge X Interactive CLI"));

    // Step 1: Choose architecture file
    const response1 = await prompts({
        type: "text",
        name: "config",
        message: "Enter path to architecture YAML file:",
        initial: "src/core/architecture/example.yaml",
    });

    const configPath = response1.config;
    let arch = loadArchitecture(configPath);
    arch = replacePlaceholders(arch);

    // Step 2: Choose actions
    const response2 = await prompts({
        type: "multiselect",
        name: "actions",
        message: "Select actions to perform:",
        choices: [
            { title: "Generate Project", value: "generate" },
            { title: "Analyze Dependencies", value: "analyze" },
            { title: "Enforce Rules", value: "rules" },
            { title: "Visualize Architecture", value: "visualize" },
        ],
        min: 1,
    });

    const actions: string[] = response2.actions;

    if (actions.includes("generate")) {
        await generateProject(arch);
    }

    let violations: ImportViolation[] = [];
    if (actions.includes("analyze") || actions.includes("rules") || actions.includes("visualize")) {
        violations = analyzeDependencies(arch);
        if (actions.includes("analyze")) {
            reportViolations(violations);
        }
    }

    if (actions.includes("rules")) {
        const suggestions = enforceRules(violations);
        reportFixSuggestions(suggestions);
    }

    if (actions.includes("visualize")) {
        await generateGraph(arch, violations, "archgraph.svg");
    }

    console.log(chalk.green.bold("🎉 All selected actions completed!"));
}
