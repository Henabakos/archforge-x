import { z } from "zod";

export const architectureSchema = z.object({
    project: z.object({
        name: z.string(),
        language: z.string(),
        framework: z.string().optional(),
    }),
    layers: z.array(
        z.object({
            name: z.string(),
            path: z.string(),
            allowedImports: z.array(z.string()).optional(),
            forbiddenImports: z.array(z.string()).optional(),
        })
    ),
});
