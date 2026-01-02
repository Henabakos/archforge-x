import fs from "fs";
import path from "path";
import yaml from "yaml";
import { z } from "zod";
import chalk from "chalk";
import { architectureSchema } from "./schema";
import { ArchitectureDefinition, ArchitectureLayer } from "./model";
import { substituteEnvVars, replacePlaceholders } from "../../utils/template";

// --- HELPERS ---

/**
 * Recursively merges two architecture definitions.
 * Layers are merged by name: Child overrides Parent.
 */
function mergeArchitectures(
    base: ArchitectureDefinition,
    child: ArchitectureDefinition
): ArchitectureDefinition {
    const layerMap = new Map<string, ArchitectureLayer>();

    // Add base layers
    base.layers.forEach((l) => layerMap.set(l.name, l));

    // Override/Add child layers
    child.layers.forEach((l) => {
        if (layerMap.has(l.name)) {
            const baseLayer = layerMap.get(l.name)!;
            layerMap.set(l.name, {
                ...baseLayer,
                ...l,
                allowedImports: l.allowedImports ?? baseLayer.allowedImports,
                forbiddenImports: l.forbiddenImports ?? baseLayer.forbiddenImports,
            });
        } else {
            layerMap.set(l.name, l);
        }
    });

    return {
        ...base,
        ...child,
        project: { ...base.project, ...child.project },
        metadata: { ...base.metadata, ...child.metadata },
        layers: Array.from(layerMap.values()),
    };
}

// --- MAIN FUNCTIONS ---

export function loadArchitecture(filePath: string): ArchitectureDefinition {
    const absolutePath = path.resolve(filePath);

    if (!fs.existsSync(absolutePath)) {
        const error = new Error(`Architecture configuration file not found: ${absolutePath}`);
        (error as any).code = "ENOENT";
        (error as any).suggestion = "Run 'archforge init' to create a new project or ensure the config file exists.";
        throw error;
    }

    // 1. Read & Env Substitution
    let rawContent = fs.readFileSync(absolutePath, "utf-8");
    rawContent = substituteEnvVars(rawContent);

    // 2. Parse Content
    let parsed: any;
    try {
        if (absolutePath.endsWith(".json") || absolutePath.endsWith(".archrc")) {
            parsed = JSON.parse(rawContent);
        } else {
            parsed = yaml.parse(rawContent);
        }
    } catch (e) {
        throw new Error(`Syntax error in ${filePath}: ${(e as Error).message}`);
    }

    // 3. Handle Inheritance (Extends)
    if (parsed.extends) {
        const parentPath = path.resolve(path.dirname(absolutePath), parsed.extends);
        console.log(chalk.gray(`   ↳ Extending configuration from: ${parsed.extends}`));
        const parentArch = loadArchitecture(parentPath);

        const { extends: _, ...childConfig } = parsed;
        parsed = mergeArchitectures(parentArch, childConfig as ArchitectureDefinition);
    }

    // 4. Validate Schema
    try {
        const validated = architectureSchema.parse(parsed);
        return processArchitecturePlaceholders(validated);
    } catch (err) {
        if (err instanceof z.ZodError) {
            const issues = err.issues.map(i => ` - ${i.path.join('.')}: ${i.message}`).join('\n');
            throw new Error(`Invalid architecture configuration:\n${issues}`);
        }
        throw err;
    }
}

function processArchitecturePlaceholders(
    arch: ArchitectureDefinition
): ArchitectureDefinition {
    const placeholders = {
        projectName: arch.project.name || "unnamed-project",
        root: arch.project.root || ".",
    };

    const newLayers = arch.layers.map((layer) => ({
        ...layer,
        path: replacePlaceholders(layer.path, placeholders),
    }));

    return {
        ...arch,
        layers: newLayers,
    };
}