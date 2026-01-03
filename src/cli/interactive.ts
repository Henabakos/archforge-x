import prompts from "prompts";
import chalk from "chalk";
import { generateProject, GeneratorOptions } from "../generators/generator";
import { ArchitectureDefinition } from "../core/architecture/model";
import { DDD_ARCHITECTURE, CLEAN_ARCHITECTURE, LAYERED_ARCHITECTURE } from "../core/architecture/defaults";

export async function interactiveCLI() {
    console.clear();
    console.log(chalk.blue.bold("🚀 ArchForge X: Policy-Driven Architecture Tool"));
    console.log(chalk.gray("--------------------------------------------------"));

    const projectNameResp = await prompts({
        type: "text",
        name: "projectName",
        message: "Enter project name:",
        initial: "my-app",
    });

    const langResponse = await prompts({
        type: "select",
        name: "language",
        message: "Select programming language:",
        choices: [
            { title: "TypeScript (Recommended)", value: "ts" },
            { title: "JavaScript", value: "js" },
        ],
    });

    // NestJS only supports TypeScript
    const frameworkChoices = langResponse.language === "ts"
        ? [
            { title: "NestJS", value: "nestjs" },
            { title: "Express", value: "express" },
          ]
        : [
            { title: "Express", value: "express" },
          ];

    const frameworkResponse = await prompts({
        type: "select",
        name: "framework",
        message: "Select framework:",
        choices: frameworkChoices,
    });

    const archResponse = await prompts({
        type: "select",
        name: "architecture",
        message: "Select architecture pattern:",
        choices: [
            { title: "DDD (Domain-Driven Design)", value: "ddd", description: "Domain, Application, Infrastructure, Interfaces" },
            { title: "Clean Architecture", value: "clean", description: "Entities, Use Cases, Controllers, Gateways" },
            { title: "Standard (Layered)", value: "layered", description: "Controller-Service-Repository" },
        ],
    });

    const ormResponse = await prompts({
        type: "select",
        name: "orm",
        message: "Select ORM:",
        choices: [
            { title: "Prisma", value: "prisma" },
            { title: "TypeORM", value: "typeorm" },
            { title: "None", value: "none" },
        ],
    });

    const dbResponse = await prompts({
        type: ormResponse.orm === "none" ? null : "select",
        name: "database",
        message: "Select Database:",
        choices: [
            { title: "PostgreSQL", value: "postgresql" },
            { title: "MySQL", value: "mysql" },
            { title: "SQLite", value: "sqlite" },
            { title: "MongoDB", value: "mongodb" },
        ],
    });

    const modulesResponse = await prompts({
        type: "multiselect",
        name: "modules",
        message: "Select optional modules:",
        choices: [
            { title: "Authentication (JWT)", value: "auth" },
            { title: "Docker Support", value: "docker" },
            { title: "CI/CD (GitHub Actions)", value: "ci" },
        ],
        hint: "- Space to select, Enter to confirm",
    });

    console.log(chalk.yellow("\n🔧 Generating project with Policy-Driven Architecture..."));

    const options: GeneratorOptions = {
        language: langResponse.language,
        framework: frameworkResponse.framework,
        architecture: archResponse.architecture,
        modules: modulesResponse.modules,
        projectName: projectNameResp.projectName,
        orm: ormResponse.orm,
        database: dbResponse.database,
    };

    // Select base architecture definition
    let baseArch: ArchitectureDefinition;
    switch (archResponse.architecture) {
        case "ddd":
            baseArch = JSON.parse(JSON.stringify(DDD_ARCHITECTURE));
            break;
        case "layered":
            baseArch = JSON.parse(JSON.stringify(LAYERED_ARCHITECTURE));
            break;
        case "clean":
        default:
            baseArch = JSON.parse(JSON.stringify(CLEAN_ARCHITECTURE));
            break;
    }

    // Customize baseArch with user choices
    baseArch.project.name = projectNameResp.projectName;
    baseArch.metadata.language = langResponse.language;
    baseArch.metadata.framework = frameworkResponse.framework;
    baseArch.metadata.orm = ormResponse.orm;
    baseArch.metadata.database = dbResponse.database;
    baseArch.metadata.modules = modulesResponse.modules;

    try {
        await generateProject(baseArch, options);

        console.log(chalk.green.bold("\n✅ Project generated successfully!"));
        console.log(chalk.blue.bold("\n📜 Contract Summary:"));
        console.log(chalk.white(`   - Pattern: ${archResponse.architecture.toUpperCase()}`));
        console.log(chalk.white(`   - Rules: Enforced via '/architecture-rules.json'`));
        console.log(chalk.white(`   - Framework: ${frameworkResponse.framework}`));

        console.log(chalk.blue(`\n👉 Next steps:`));
        console.log(`   cd ${options.projectName}`);
        console.log(`   npm install`);
        console.log(`   npm run start:dev`);
        console.log(chalk.gray(`\nTo add a custom layer, update the 'layers' array in 'architecture-rules.json' and run 'archforge sync'.`));

    } catch (error) {
        console.error(chalk.red("\n❌ Error generating project:"), error);
    }
}