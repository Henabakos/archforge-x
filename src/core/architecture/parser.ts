// src/core/architecture/parser.ts
import fs from "fs";
import path from "path";
import yaml from "yaml";
import { z } from "zod";
import chalk from "chalk";
import { architectureSchema } from "./schema";
import { ArchitectureDefinition, ArchitectureLayer } from "./model";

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
            // Merge arrays (allow/forbidden) rather than strict replace? 
            // Usually, child config should fully control the layer spec to avoid ambiguity.
            // We'll adopt a strategy where Child properties overwrite Base properties.
            const baseLayer = layerMap.get(l.name)!;
            layerMap.set(l.name, {
                ...baseLayer,
                ...l,
                // Merge import rules if defined in both, or overwrite? 
                // Overwriting is safer for strict control.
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

/**
 * Replaces ${VAR_NAME} with environment variable values.
 */
function substituteEnvVars(content: string): string {
    return content.replace(/\$\{([^}]+)\}/g, (_, key) => {
        const val = process.env[key];
        if (!val) {
            console.warn(chalk.yellow(`⚠️  Warning: Environment variable \${${key}} is not defined.`));
            return "";
        }
        return val;
    });
}

// --- MAIN FUNCTIONS ---

export function loadArchitecture(filePath: string): ArchitectureDefinition {
    const absolutePath = path.resolve(filePath);

    if (!fs.existsSync(absolutePath)) {
        throw new Error(`Architecture configuration file not found: ${absolutePath}`);
    }

    // 1. Read & Env Substitution
    let rawContent = fs.readFileSync(absolutePath, "utf-8");
    rawContent = substituteEnvVars(rawContent);

    // 2. Parse YAML
    let parsed: any;
    try {
        parsed = yaml.parse(rawContent);
    } catch (e) {
        throw new Error(`YAML syntax error in ${filePath}: ${(e as Error).message}`);
    }

    // 3. Handle Inheritance (Extends)
    if (parsed.extends) {
        const parentPath = path.resolve(path.dirname(absolutePath), parsed.extends);
        console.log(chalk.gray(`   ↳ Extending configuration from: ${parsed.extends}`));
        const parentArch = loadArchitecture(parentPath);

        // Remove 'extends' from child to prevent infinite loops if logic changes
        const { extends: _, ...childConfig } = parsed;

        // Validate child partial before merging? 
        // No, we merge first, then validate the result against the schema.
        // However, we cast to any to allow merging logic to run on partials.
        parsed = mergeArchitectures(parentArch, childConfig as ArchitectureDefinition);
    }

    // 4. Validate Schema
    try {
        const validated = architectureSchema.parse(parsed);
        return validated;
    } catch (err) {
        if (err instanceof z.ZodError) {
            const issues = err.issues.map(i => ` - ${i.path.join('.')}: ${i.message}`).join('\n');
            throw new Error(`Invalid architecture configuration:\n${issues}`);
        }
        throw err;
    }
}

export function replacePlaceholders(
    arch: ArchitectureDefinition
): ArchitectureDefinition {
    const projectName = arch.project.name || "unnamed-project";
    const projectRoot = arch.project.root || ".";

    // Helper to replace string placeholders
    const processString = (str: string) => {
        return str
            .replace(/\{\{projectName\}\}/g, projectName)
            .replace(/\{\{root\}\}/g, projectRoot);
    };

    const newLayers = arch.layers.map((layer) => ({
        ...layer,
        path: processString(layer.path),
        // If we had description, we could process that too
    }));

    return {
        ...arch,
        layers: newLayers,
    };
}