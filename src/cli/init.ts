import { Command } from "commander";
import fs from "fs";
import chalk from "chalk";
import path from "path";

export const initCommand = new Command("init")
    .description("Initialize a new architecture configuration file (archforge.yaml)")
    .action(() => {
        const configPath = path.resolve(process.cwd(), "archforge.yaml");

        // 1. Safety Check: Don't overwrite existing config
        if (fs.existsSync(configPath)) {
            console.log(chalk.yellow("⚠️  Configuration file 'archforge.yaml' already exists."));
            console.log(chalk.gray(`   Path: ${configPath}`));
            console.log(chalk.blue("   Run 'archforge analyze' or 'archforge generate' to use it."));
            return;
        }

        // 2. Define the Professional Template
        // This includes all fields required by your Zod schema (metadata, project, layers)
        const template = `
version: "1.0"
name: "Enterprise Architecture Config"
project:
  name: "my-awesome-project"
  root: "."

metadata:
  type: "clean"        # Options: clean, ddd, hexagonal, layered
  language: "ts"       # Options: ts, js, py, go
  framework: "nestjs"  # Options: nestjs, express, django, flask, gin
  version: "1.0.0"
  modules:             # Optional modules to scaffold
    - "auth"
    - "docker"

# Define your architecture layers and dependency rules here
layers:
  - name: "domain"
    path: "src/domain"
    description: "Core business logic and entities (Enterprise Rules)"
    strict: true
    forbiddenImports: ["infrastructure", "interface", "application"]

  - name: "application"
    path: "src/application"
    description: "Use cases and application logic"
    allowedImports: ["domain"]

  - name: "infrastructure"
    path: "src/infrastructure"
    description: "External tools, databases, and third-party services"
    allowedImports: ["domain", "application"]

  - name: "interface"
    path: "src/interface"
    description: "Controllers, API endpoints, and Presenters"
    allowedImports: ["application"]
`.trim();

        // 3. Write the file
        try {
            fs.writeFileSync(configPath, template, "utf-8");
            console.log(chalk.green.bold("✅ Successfully initialized 'archforge.yaml'"));
            console.log(chalk.white("   You can now customize the layers in the file."));
            console.log(chalk.gray("\nNext steps:"));
            console.log(chalk.cyan("   1. archforge generate"));
            console.log(chalk.cyan("   2. archforge analyze"));
        } catch (err) {
            console.error(chalk.red("❌ Failed to create configuration file:"), (err as Error).message);
            process.exit(1);
        }
    });