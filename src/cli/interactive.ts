import prompts from "prompts";
import chalk from "chalk";
import { generateProject, GeneratorOptions } from "../generators/generator";
import { ArchitectureDefinition } from "../core/architecture/model";

export async function interactiveCLI() {
    console.clear();
    console.log(chalk.blue.bold("🚀 Welcome to ArchForge X Interactive CLI"));
    console.log(chalk.gray("-----------------------------------------"));

    const langResponse = await prompts({
        type: "select",
        name: "language",
        message: "Select programming language:",
        choices: [
            { title: "TypeScript (Recommended)", value: "ts" },
            { title: "JavaScript", value: "js" },
            { title: "Python", value: "py" },
            { title: "Go", value: "go" },
        ],
    });

    const frameworkResponse = await prompts({
        type: "select",
        name: "framework",
        message: "Select framework:",
        choices:
            langResponse.language === "ts" || langResponse.language === "js"
                ? [
                    { title: "NestJS", value: "nestjs" },
                    { title: "Express", value: "express" },
                ]
                : langResponse.language === "py"
                    ? [
                        { title: "Django", value: "django" },
                        { title: "Flask", value: "flask" },
                    ]
                    : [
                        { title: "Gin", value: "gin" },
                        { title: "Standard Lib", value: "go" },
                    ],
    });

    const archResponse = await prompts({
        type: "select",
        name: "architecture",
        message: "Select architecture style:",
        choices: [
            { title: "Clean Architecture (Recommended)", value: "clean" },
            { title: "Domain Driven Design", value: "ddd" },
            { title: "Layered Architecture", value: "layered" },
            { title: "Hexagonal Architecture", value: "hexagonal" },
        ],
    });

    const ormResponse = await prompts({
        type: "select",
        name: "orm",
        message: "Select ORM:",
        choices:
            langResponse.language === "ts" || langResponse.language === "js"
                ? [
                    { title: "Prisma", value: "prisma" },
                    { title: "TypeORM", value: "typeorm" },
                    { title: "Sequelize", value: "sequelize" },
                    { title: "Drizzle", value: "drizzle" },
                    { title: "None", value: "none" },
                ]
                : langResponse.language === "py"
                    ? [
                        { title: "SQLAlchemy", value: "sqlalchemy" },
                        { title: "Django ORM", value: "django" },
                        { title: "None", value: "none" },
                    ]
                    : [
                        { title: "GORM", value: "gorm" },
                        { title: "SQLC", value: "sqlc" },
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
            { title: "Caching (Redis)", value: "cache" },
            { title: "Docker Support", value: "docker" },
            { title: "CI/CD (GitHub Actions)", value: "ci" },
        ],
        hint: "- Space to select, Enter to confirm",
    });

    const projectNameResp = await prompts({
        type: "text",
        name: "projectName",
        message: "Enter project name:",
        initial: "my-app",
    });

    console.log(chalk.yellow("\n🔧 Generating project..."));

    const options: GeneratorOptions = {
        // mode: 'professional',
        language: langResponse.language,
        framework: frameworkResponse.framework,
        architecture: archResponse.architecture,
        modules: modulesResponse.modules,
        projectName: projectNameResp.projectName,
        orm: ormResponse.orm,
        database: dbResponse.database,
    };

    // Create a dummy arch definition for the generator
    const dummyArch: ArchitectureDefinition = {
        version: "1.0",
        name: "Interactive Project",
        project: {
            name: projectNameResp.projectName,
            root: "."
        },
        metadata: {
            type: archResponse.architecture,
            language: langResponse.language,
            framework: frameworkResponse.framework,
            modules: modulesResponse.modules,
            orm: ormResponse.orm,
            database: dbResponse.database
        },
        layers: []
    };

    try {
        await generateProject(dummyArch, options);

        console.log(chalk.blue(`\n👉 Next steps:`));
        console.log(`   cd ${options.projectName}`);
        if (options.language === 'ts' || options.language === 'js') {
            console.log(`   npm install`);
            console.log(`   npm run start:dev`);
        } else if (options.language === 'py') {
            console.log(`   pip install -r requirements.txt`);
            console.log(`   python run.py`);
        } else {
            console.log(`   go mod tidy`);
            console.log(`   go run cmd/server/main.go`);
        }
    } catch (error) {
        console.error(chalk.red("\n❌ Error generating project:"), error);
    }
}