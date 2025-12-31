import fs from "fs-extra";
import path from "path";
import { ImportViolation } from "../analyzers/dependency";
import { ArchitectureDefinition } from "../core/architecture/model";
import Viz from "viz.js";
import { Module, render } from "viz.js/full.render.js";

export function generateGraph(
    arch: ArchitectureDefinition,
    violations: ImportViolation[] = [],
    outputFile: string = "archgraph.svg"
) {
    const violationMap = new Map<string, number>();
    violations.forEach(v => {
        const key = `${v.fromLayer}->${v.importedLayer}`;
        violationMap.set(key, (violationMap.get(key) || 0) + 1);
    });

    let dot = `digraph G {
      rankdir=TB;
      splines=ortho;
      node [shape=component, style="filled,rounded", fontname="Helvetica", penwidth=2];
      edge [fontname="Helvetica", fontsize=10];
      
      subgraph cluster_legend {
        label="Legend";
        fontsize=10;
        style=dashed;
        "Allowed" [shape=box, color="#2ecc71", fontcolor="#2ecc71"];
        "Forbidden" [shape=box, color="#e74c3c", fontcolor="#e74c3c"];
      }
    `;

    arch.layers.forEach((layer) => {
        const color = "#ecf0f1";
        const borderColor = "#2c3e50";
        dot += `  "${layer.name}" [label=<<B>${layer.name}</B><BR/><FONT POINT-SIZE="10">${layer.path}</FONT>>, fillcolor="${color}", color="${borderColor}"];\n`;
    });

    arch.layers.forEach((layer) => {
        if (layer.allowedImports) {
            layer.allowedImports.forEach((target) => {
                dot += `  "${layer.name}" -> "${target}" [color="#2ecc71", penwidth=2, label="allowed"];\n`;
            });
        }

        if (layer.forbiddenImports) {
            layer.forbiddenImports.forEach((target) => {
                const key = `${layer.name}->${target}`;
                const count = violationMap.get(key);

                if (count) {
                    dot += `  "${layer.name}" -> "${target}" [color="#e74c3c", penwidth=3, style=bold, fontcolor="red", label="✖ ${count} violations"];\n`;
                }
            });
        }

        violations.forEach(v => {
            if (v.fromLayer === layer.name) {
                const isExplicitlyForbidden = layer.forbiddenImports?.includes(v.importedLayer);
                const isExplicitlyAllowed = layer.allowedImports?.includes(v.importedLayer);

                if (!isExplicitlyForbidden && !isExplicitlyAllowed) {
                    const key = `${v.fromLayer}->${v.importedLayer}`;
                    if (!dot.includes(`"${v.fromLayer}" -> "${v.importedLayer}"`)) {
                        const count = violationMap.get(key);
                        dot += `  "${v.fromLayer}" -> "${v.importedLayer}" [color="#f39c12", style=dashed, penwidth=2, label="⚠ ${count} warning"];\n`;
                    }
                }
            }
        });
    });

    dot += "}";

    const viz = new Viz({ Module, render });
    viz.renderString(dot)
        .then((svg: string) => {
            const absoluteOutput = path.resolve(outputFile);
            fs.writeFileSync(absoluteOutput, svg, "utf-8");
            console.log(`📊 High-resolution architecture graph saved to ${absoluteOutput}`);
        })
        .catch((err: any) => {
            console.error("❌ Error generating visualization:", err);
        });
}