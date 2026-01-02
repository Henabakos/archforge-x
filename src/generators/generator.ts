import chalk from "chalk";
import { ArchitectureDefinition } from "../core/architecture/model";
import { GeneratorOptions } from "./base";
import { GeneratorRegistry } from "./registry";

// Import Generators
import { ExpressGenerator } from "./node/express";
import { NestJSGenerator } from "./node/nestjs";

// Re-export options for compatibility
export { GeneratorOptions };

// Register Generators
GeneratorRegistry.register("ts:express", new ExpressGenerator());
GeneratorRegistry.register("js:express", new ExpressGenerator());
GeneratorRegistry.register("ts:nestjs", new NestJSGenerator());
GeneratorRegistry.register("js:nestjs", new NestJSGenerator());

export async function generateProject(arch: ArchitectureDefinition, options: GeneratorOptions = {}) {
    const lang = options.language || arch.metadata.language || "ts";
    const fw = options.framework || arch.metadata.framework || "";

    console.log(chalk.blueBright(`🔍 Looking for generator for ${lang} + ${fw}...`));

    const generator = GeneratorRegistry.getGenerator(lang, fw);

    if (!generator) {
        const available = GeneratorRegistry.listGenerators();
        console.error(chalk.red(`❌ No generator found for language: ${lang} and framework: ${fw}`));
        console.log(chalk.yellow(`\nAvailable generators:`));
        available.forEach(gen => console.log(chalk.gray(`   - ${gen}`)));
        console.log(chalk.yellow(`\n💡 Tip: Use 'archforge init' for interactive project setup.`));
        throw new Error(`No generator available for ${lang}:${fw}`);
    }

    try {
        await generator.generate(arch, options);
    } catch (error) {
        console.error(chalk.red("\n❌ Error during generation:"));
        if (error instanceof Error) {
            console.error(chalk.red(`   ${error.message}`));
            if (error.stack && process.env.DEBUG) {
                console.error(chalk.gray(error.stack));
            }
        } else {
            console.error(chalk.red(`   ${String(error)}`));
        }
        console.log(chalk.yellow("\n💡 Tip: Check the error above and ensure all required options are provided."));
        throw error;
    }
}
