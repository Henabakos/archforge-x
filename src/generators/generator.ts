import chalk from "chalk";
import { ArchitectureDefinition } from "../core/architecture/model";
import { GeneratorOptions } from "./base";
import { GeneratorRegistry } from "./registry";

// Import Generators
import { ExpressGenerator } from "./node/express";
import { NestJSGenerator } from "./node/nestjs";
import { NextJSGenerator } from "./node/nextjs";
import { FastAPIGenerator } from "./python/fastapi";
import { DjangoGenerator } from "./python/django";
import { GoGinGenerator } from "./go/gin";

// Re-export options for compatibility
export { GeneratorOptions };

// Register Generators
GeneratorRegistry.register("ts:express", new ExpressGenerator());
GeneratorRegistry.register("js:express", new ExpressGenerator());
GeneratorRegistry.register("ts:nestjs", new NestJSGenerator());
GeneratorRegistry.register("js:nestjs", new NestJSGenerator()); // NestJS usually TS, but just in case
GeneratorRegistry.register("ts:nextjs", new NextJSGenerator()); // Next.js
GeneratorRegistry.register("js:nextjs", new NextJSGenerator());

GeneratorRegistry.register("py:fastapi", new FastAPIGenerator());
GeneratorRegistry.register("py:django", new DjangoGenerator());
GeneratorRegistry.register("py", new FastAPIGenerator()); // Default Python

GeneratorRegistry.register("go:gin", new GoGinGenerator());
GeneratorRegistry.register("go", new GoGinGenerator()); // Default Go

export async function generateProject(arch: ArchitectureDefinition, options: GeneratorOptions = {}) {
    const lang = options.language || arch.metadata.language || "ts";
    const fw = options.framework || arch.metadata.framework || "";

    console.log(chalk.blueBright(`🔍 Looking for generator for ${lang} + ${fw}...`));

    const generator = GeneratorRegistry.getGenerator(lang, fw);

    if (!generator) {
        console.error(chalk.red(`❌ No generator found for language: ${lang} and framework: ${fw}`));
        console.log(chalk.yellow(`Available generators: ${GeneratorRegistry.listGenerators().join(", ")}`));
        return;
    }

    try {
        await generator.generate(arch, options);
    } catch (error) {
        console.error(chalk.red("❌ Error during generation:"), error);
        throw error;
    }
}
