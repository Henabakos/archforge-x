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
    const layerNames = arch.layers.map((l) => l.name);

    // Map violations for highlighting
    const violationSet = new Set(
        violations.map((v) => `${v.fromLayer}->${v.importedLayer}`)
    );

    let dot = "digraph G {\n  rankdir=LR;\n  node [shape=box, style=filled, color=lightblue];\n";

    // Add nodes
    for (const layer of arch.layers) {
        dot += `  "${layer.name}" [label="${layer.name}"];\n`;
    }

    // Add edges
    for (const vLayer of arch.layers) {
        for (const allowed of vLayer.allowedImports || []) {
            const edgeColor = violationSet.has(`${vLayer.name}->${allowed}`) ? "red" : "black";
            dot += `  "${vLayer.name}" -> "${allowed}" [color=${edgeColor}];\n`;
        }
        for (const forbidden of vLayer.forbiddenImports || []) {
            const edgeColor = violationSet.has(`${vLayer.name}->${forbidden}`) ? "red" : "grey";
            dot += `  "${vLayer.name}" -> "${forbidden}" [color=${edgeColor}, style=dashed];\n`;
        }
    }

    dot += "}";

    // Generate SVG with viz.js
    const viz = new Viz({ Module, render });
    viz.renderString(dot)
        .then((svg: string) => {
            fs.writeFileSync(path.resolve(outputFile), svg, "utf-8");
            console.log(`📊 Architecture graph saved to ${outputFile}`);
        })
        .catch((err: any) => {
            console.error("❌ Error generating graph:", err);
        });
}
