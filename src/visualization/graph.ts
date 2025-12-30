import fs from "fs";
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
    // Determine violation density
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

    // Add Nodes (Layers)
    arch.layers.forEach((layer) => {
        const color = "#ecf0f1"; // Default light gray
        const borderColor = "#2c3e50";
        dot += `  "${layer.name}" [label=<<B>${layer.name}</B><BR/><FONT POINT-SIZE="10">${layer.path}</FONT>>, fillcolor="${color}", color="${borderColor}"];\n`;
    });

    // Add Edges
    arch.layers.forEach((layer) => {
        // Allowed Edges
        if (layer.allowedImports) {
            layer.allowedImports.forEach((target) => {
                const key = `${layer.name}->${target}`;
                const violationCount = violationMap.get(key);

                // If it's allowed but listed in violations (meaning it was a "strict allowed" check failure context, or just drawing the allowed path)
                // Actually, if it is in allowedImports, it is NOT a violation usually, unless specific strict flags.
                // We draw allowed lines as Green.
                dot += `  "${layer.name}" -> "${target}" [color="#2ecc71", penwidth=2, label="allowed"];\n`;
            });
        }

        // Forbidden Edges (Draw ONLY if violation occurs)
        if (layer.forbiddenImports) {
            layer.forbiddenImports.forEach((target) => {
                const key = `${layer.name}->${target}`;
                const count = violationMap.get(key);

                if (count) {
                    dot += `  "${layer.name}" -> "${target}" [color="#e74c3c", penwidth=3, style=bold, fontcolor="red", label="✖ ${count} violations"];\n`;
                }
            });
        }

        // Unlisted violations (Implicitly forbidden if strict mode, or explicitly logged)
        violations.forEach(v => {
            if (v.fromLayer === layer.name) {
                // Check if we already drew this
                const isExplicitlyForbidden = layer.forbiddenImports?.includes(v.importedLayer);
                const isExplicitlyAllowed = layer.allowedImports?.includes(v.importedLayer);

                if (!isExplicitlyForbidden && !isExplicitlyAllowed) {
                    // This is an implicit violation (Strict mode)
                    const key = `${v.fromLayer}->${v.importedLayer}`;
                    // Avoid duplicate edges in DOT
                    if (!dot.includes(`"${v.fromLayer}" -> "${v.importedLayer}"`)) {
                        const count = violationMap.get(key);
                        dot += `  "${v.fromLayer}" -> "${v.importedLayer}" [color="#f39c12", style=dashed, penwidth=2, label="⚠ ${count} warning"];\n`;
                    }
                }
            }
        });
    });

    dot += "}";

    // Render
    const viz = new Viz({ Module, render });
    viz.renderString(dot)
        .then((svg: string) => {
            fs.writeFileSync(path.resolve(outputFile), svg, "utf-8");
            console.log(`📊 High-resolution architecture graph saved to ${outputFile}`);
        })
        .catch((err: any) => {
            console.error("❌ Error generating visualization:", err);
        });
}