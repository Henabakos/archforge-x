import fs from "fs-extra";
import path from "path";
import yaml from "js-yaml";
import { ArchitectureDefinition } from "./model";

export interface ValidationResult {
    success: boolean;
    errors: string[];
    warnings: string[];
}

export class ArchitectureValidator {
    async validate(projectRoot: string): Promise<ValidationResult> {
        const configPath = path.join(projectRoot, "archforge.yaml");
        if (!fs.existsSync(configPath)) {
            return { success: false, errors: ["archforge.yaml not found"], warnings: [] };
        }

        const config = yaml.load(fs.readFileSync(configPath, "utf8")) as any;
        const errors: string[] = [];
        const warnings: string[] = [];

        // 1. Validate Folder Structure
        if (config.layers) {
            for (const [name, layer] of Object.entries(config.layers) as [string, any][]) {
                const layerPath = path.join(projectRoot, layer.path);
                if (!fs.existsSync(layerPath)) {
                    errors.push(`Layer "${name}" path not found: ${layer.path}`);
                }
            }
        }

        // 2. Validate Custom Folders
        if (config.customStructure?.enabled && config.customStructure.folders) {
            for (const folder of config.customStructure.folders) {
                const folderPath = path.join(projectRoot, folder.path);
                if (!fs.existsSync(folderPath)) {
                    errors.push(`Custom folder not found: ${folder.path}`);
                }
            }
        }

        // 3. Validate Naming Conventions
        if (config.naming) {
            this.validateNamingConventions(projectRoot, config.naming, errors);
        }

        // 4. Validate Layer Imports (Basic check for forbidden imports in files)
        if (config.layers && config.rules?.enforceLayerBoundaries) {
            this.validateLayerImports(projectRoot, config.layers, errors);
        }

        return {
            success: errors.length === 0,
            errors,
            warnings
        };
    }

    private validateNamingConventions(root: string, naming: any, errors: string[]) {
        // Simple check: scan src and verify file suffixes
        const scanDir = (dir: string) => {
            if (!fs.existsSync(dir)) return;
            const files = fs.readdirSync(dir);
            for (const file of files) {
                const fullPath = path.join(dir, file);
                if (fs.statSync(fullPath).isDirectory()) {
                    scanDir(fullPath);
                } else {
                    const lowerFile = file.toLowerCase();
                    if (dir.includes("services") && naming.services) {
                        const pattern = naming.services.replace("*", "").toLowerCase();
                        if (!lowerFile.includes(pattern)) {
                            errors.push(`Naming violation: Service file "${file}" does not match pattern "${naming.services}"`);
                        }
                    }
                    if (dir.includes("repositories") && naming.repositories) {
                        const pattern = naming.repositories.replace("*", "").toLowerCase();
                        if (!lowerFile.includes(pattern)) {
                            errors.push(`Naming violation: Repository file "${file}" does not match pattern "${naming.repositories}"`);
                        }
                    }
                }
            }
        };
        scanDir(path.join(root, "src"));
    }

    private validateLayerImports(root: string, layers: any, errors: string[]) {
        // This is a complex task for a simple validator, but we can do a basic grep-like check
        // for forbidden layer paths in files of other layers.
        for (const [name, layer] of Object.entries(layers) as [string, any][]) {
            const layerPath = path.join(root, layer.path);
            if (!fs.existsSync(layerPath)) continue;

            const canImport = layer.canImport || [];
            const forbiddenLayers = Object.keys(layers).filter(l => l !== name && !canImport.includes(l));

            const scanFiles = (dir: string) => {
                const files = fs.readdirSync(dir);
                for (const file of files) {
                    const fullPath = path.join(dir, file);
                    if (fs.statSync(fullPath).isDirectory()) {
                        scanFiles(fullPath);
                    } else if (file.endsWith(".ts") || file.endsWith(".py") || file.endsWith(".go")) {
                        const content = fs.readFileSync(fullPath, "utf8");
                        for (const forbidden of forbiddenLayers) {
                            const forbiddenPath = layers[forbidden].path.replace("src/", "");
                            if (content.includes(forbiddenPath) && !content.includes(`from .`)) {
                                errors.push(`Architecture violation: Layer "${name}" (${file}) imports from forbidden layer "${forbidden}"`);
                            }
                        }
                    }
                }
            };
            scanFiles(layerPath);
        }
    }
}
