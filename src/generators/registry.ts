import { ProjectGenerator, GeneratorOptions } from "./base";
import { ArchitectureDefinition } from "../core/architecture/model";

export class GeneratorRegistry {
    private static generators: Map<string, ProjectGenerator> = new Map();

    static register(key: string, generator: ProjectGenerator) {
        this.generators.set(key, generator);
    }

    static getGenerator(language: string, framework: string): ProjectGenerator | undefined {
        // Try exact match first
        const key = `${language}:${framework}`;
        if (this.generators.has(key)) {
            return this.generators.get(key);
        }

        // Fallback to language only if framework specific one not found (or if framework is generic)
        if (this.generators.has(language)) {
            return this.generators.get(language);
        }

        return undefined;
    }

    static listGenerators(): string[] {
        return Array.from(this.generators.keys());
    }
}
