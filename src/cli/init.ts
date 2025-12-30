import { Command } from "commander";
import chalk from "chalk";
import fs from "fs";
import { loadArchitecture, replacePlaceholders } from "../core/architecture/parser";

export const initCommand = new Command("init")
    .description("Initialize a project using an architecture definition")
    .option(
        "-c, --config <path>",
        "Path to architecture YAML file",
        "src/core/architecture/example.yaml"
    )
    .action((options) => {
        try {
            let arch = loadArchitecture(options.config);
            arch = replacePlaceholders(arch);

            console.log(chalk.greenBright.bold("✅ Architecture loaded successfully!"));
            console.log(chalk.cyan("Project:"), arch.project.name);

            arch.layers.forEach((layer) => {
                const exists = fs.existsSync(layer.path);
                const status = exists
                    ? chalk.green("✔ exists")
                    : chalk.red("⚠ does not exist");
                console.log(
                    chalk.yellow(`Layer: ${layer.name}`),
                    `Path: ${layer.path}`,
                    status
                );
            });
        } catch (err) {
            console.log(chalk.red.bold("❌ Error:"), (err as Error).message);
            process.exit(1);
        }
    });
