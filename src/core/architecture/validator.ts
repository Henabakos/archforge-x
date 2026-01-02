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
    private normalizeLayers(layers: any): Array<{ name: string; path: string; canImport?: string[] }> {
        if (!layers) return [];
        if (Array.isArray(layers)) {
            return layers.map(layer => ({
                name: layer.name || String(layer),
                path: layer.path || "",
                canImport: layer.canImport || layer.allowedImports || []
            }));
        }
        return Object.entries(layers).map(([name, layer]: [string, any]) => ({
            name,
            path: layer.path || "",
            canImport: layer.canImport || layer.allowedImports || []
        }));
    }

    async validate(projectRoot: string): Promise<ValidationResult> {
        let configPath = path.join(projectRoot, "architecture-rules.json");
        if (!fs.existsSync(configPath)) {
            configPath = path.join(projectRoot, ".archrc");
        }
        if (!fs.existsSync(configPath)) {
            configPath = path.join(projectRoot, "archforge.yaml");
        }

        if (!fs.existsSync(configPath)) {
            return { success: false, errors: ["architecture-rules.json or .archrc not found"], warnings: [] };
        }

        let config: any;
        try {
            const content = fs.readFileSync(configPath, "utf8");
            if (configPath.endsWith(".json") || configPath.endsWith(".archrc")) {
                config = JSON.parse(content);
            } else {
                config = yaml.load(content) as any;
            }
        } catch (error) {
            return {
                success: false,
                errors: [`Failed to parse config: ${error instanceof Error ? error.message : String(error)}`],
                warnings: []
            };
        }

        const errors: string[] = [];
        const warnings: string[] = [];

        const layers = this.normalizeLayers(config.layers);

        // 1. Validate Folder Structure
        for (const layer of layers) {
            if (!layer.path) {
                errors.push(`Layer "${layer.name}" missing path definition`);
                continue;
            }
            const layerPath = path.join(projectRoot, layer.path);
            if (!fs.existsSync(layerPath)) {
                errors.push(`Architecture violation: Missing directory for layer "${layer.name}" at ${layer.path}`);
            }
        }

        // 2. Validate Naming Conventions
        if (config.naming) {
            this.validateNamingConventions(projectRoot, config.naming, errors, warnings);
        }

        // 3. Validate Layer Imports
        if (layers.length > 0 && config.rules?.enforceLayerBoundaries) {
            this.validateLayerImports(projectRoot, layers, errors);
        }

        return {
            success: errors.length === 0,
            errors,
            warnings
        };
    }

    private validateNamingConventions(root: string, naming: any, errors: string[], warnings: string[]) {
        const scanDir = (dir: string) => {
            if (!fs.existsSync(dir)) return;
            const files = fs.readdirSync(dir);
            for (const file of files) {
                const fullPath = path.join(dir, file);
                if (fs.statSync(fullPath).isDirectory()) {
                    scanDir(fullPath);
                } else {
                    if (file.includes(".test.") || file.includes(".spec.")) continue;

                    const lowerFile = file.toLowerCase();
                    if (dir.includes("services") && naming.services) {
                        const pattern = naming.services.replace("*", "").toLowerCase();
                        if (!lowerFile.includes(pattern)) {
                            warnings.push(`Naming suggestion: Service file "${file}" should match pattern "${naming.services}"`);
                        }
                    }
                    if (dir.includes("repositories") && naming.repositories) {
                        const pattern = naming.repositories.replace("*", "").toLowerCase();
                        if (!lowerFile.includes(pattern)) {
                            warnings.push(`Naming suggestion: Repository file "${file}" should match pattern "${naming.repositories}"`);
                        }
                    }
                }
            }
        };
        const srcPath = path.join(root, "src");
        if (fs.existsSync(srcPath)) {
            scanDir(srcPath);
        }
    }

    private validateLayerImports(root: string, layers: Array<{ name: string; path: string; canImport?: string[] }>, errors: string[]) {
        const layerMap = new Map<string, { name: string; path: string; canImport: string[] }>();
        for (const layer of layers) {
            layerMap.set(layer.name, {
                name: layer.name,
                path: layer.path,
                canImport: layer.canImport || []
            });
        }

        for (const layer of layers) {
            const layerPath = path.join(root, layer.path);
            if (!fs.existsSync(layerPath)) continue;

            const canImport = layer.canImport || [];
            const forbiddenLayers = layers
                .filter(l => l.name !== layer.name && !canImport.includes(l.name))
                .map(l => l.name);

            const scanFiles = (dir: string) => {
                const files = fs.readdirSync(dir);
                for (const file of files) {
                    const fullPath = path.join(dir, file);
                    if (fs.statSync(fullPath).isDirectory()) {
                        scanFiles(fullPath);
                    } else if (file.endsWith(".ts") || file.endsWith(".js")) {
                        if (file.includes(".test.") || file.includes(".spec.")) continue;

                        try {
                            const content = fs.readFileSync(fullPath, "utf8");
                            const relativePath = path.relative(root, fullPath);

                            for (const forbiddenLayerName of forbiddenLayers) {
                                const forbiddenLayer = layerMap.get(forbiddenLayerName);
                                if (!forbiddenLayer) continue;

                                const forbiddenPath = forbiddenLayer.path.replace(/^src\//, "");
                                const pathSegments = forbiddenPath.split("/");
                                const lastSegment = pathSegments[pathSegments.length - 1];

                                const pattern = new RegExp(`from ['"]\\.\\./.*${lastSegment}`, "g");
                                if (pattern.test(content)) {
                                    errors.push(
                                        `Architecture violation: Layer "${layer.name}" (${relativePath}) imports from forbidden layer "${forbiddenLayerName}"`
                                    );
                                    break;
                                }
                            }
                        } catch (error) {
                            continue;
                        }
                    }
                }
            };
            scanFiles(layerPath);
        }
    }
}
