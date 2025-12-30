import fs from "fs";
import path from "path";
import yaml from "yaml";
import { architectureSchema } from "./schema";
import { ArchitectureDefinition } from "./model";

export function loadArchitecture(filePath: string): ArchitectureDefinition {
    const absolutePath = path.resolve(filePath);

    if (!fs.existsSync(absolutePath)) {
        throw new Error(`Architecture file not found: ${absolutePath}`);
    }

    const raw = fs.readFileSync(absolutePath, "utf-8");
    const parsed = yaml.parse(raw);

    try {
        const validated = architectureSchema.parse(parsed);
        return validated;
    } catch (err) {
        throw new Error(`Invalid architecture file: ${(err as Error).message}`);
    }
}


export function replacePlaceholders(
    arch: ArchitectureDefinition
): ArchitectureDefinition {
    const projectName = arch.project.name;

    const newLayers = arch.layers.map((layer) => ({
        ...layer,
        path: layer.path.replace("{{projectName}}", projectName),
    }));

    return {
        ...arch,
        layers: newLayers,
    };
}
