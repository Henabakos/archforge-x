import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import { ArchitectureDefinition } from "../core/architecture/model";
import { generateBaseFile } from "./templates/base";

export async function generateProject(arch: ArchitectureDefinition) {
    console.log(chalk.blueBright("🚀 Starting project generation..."));

    for (const layer of arch.layers) {
        const absolutePath = path.resolve(layer.path);

        // Check if folder exists
        if (fs.existsSync(absolutePath)) {
            console.log(
                chalk.yellow(`⚠ Layer folder already exists: ${absolutePath}`)
            );
        } else {
            fs.mkdirpSync(absolutePath);
            console.log(chalk.green(`✔ Created layer folder: ${absolutePath}`));
        }

        // Generate README.md
        const readmeContent = `# ${layer.name} Layer

Path: ${layer.path}

Allowed Imports: ${layer.allowedImports ? layer.allowedImports.join(", ") : "Any"
            }

Forbidden Imports: ${layer.forbiddenImports ? layer.forbiddenImports.join(", ") : "None"
            }
`;

        fs.writeFileSync(path.join(absolutePath, "README.md"), readmeContent);
        console.log(chalk.green(`✔ README.md created for layer: ${layer.name}`));

        // Generate base file
        const baseFileContent = generateBaseFile(layer.name);
        fs.writeFileSync(path.join(absolutePath, `${layer.name}.ts`), baseFileContent);
        console.log(chalk.green(`✔ Base file created for layer: ${layer.name}`));
    }

    console.log(chalk.blueBright("✅ Project generation completed!"));
}
