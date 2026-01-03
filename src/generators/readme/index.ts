/**
 * README Generation System - Main Generator
 * 
 * This is the main entry point for README generation.
 * It composes sections based on configuration and audience.
 */

import { GeneratorOptions } from "../generator";
import {
    ReadmeAudience,
    ReadmeGeneratorOptions,
    ReadmeGenerationResult,
    ReadmeOutput,
    ReadmeContext,
    SectionId,
    DEFAULT_README_OPTIONS,
} from "./types";
import { buildReadmeContext } from "./context";
import { getSectionsForConfig, ALL_SECTIONS } from "./sections";

// ============================================================================
// Main Generator Class
// ============================================================================

export class ReadmeGenerator {
    private options: ReadmeGeneratorOptions;
    private generatorOptions: GeneratorOptions;
    private context: ReadmeContext;

    constructor(
        generatorOptions: GeneratorOptions,
        readmeOptions: Partial<ReadmeGeneratorOptions> = {}
    ) {
        this.generatorOptions = generatorOptions;
        this.options = { ...DEFAULT_README_OPTIONS, ...readmeOptions };
        this.context = buildReadmeContext(generatorOptions);
    }

    /**
     * Generate README(s) based on configuration
     */
    generate(): ReadmeGenerationResult {
        const warnings: string[] = [];
        
        // Generate primary README
        const primary = this.generateForAudience(this.options.audience);

        // Generate additional READMEs if requested
        const additional: ReadmeOutput[] = [];
        if (this.options.generateAllAudiences) {
            const audiences: ReadmeAudience[] = ["beginner", "standard", "advanced"];
            for (const audience of audiences) {
                if (audience !== this.options.audience) {
                    additional.push(this.generateForAudience(audience));
                }
            }
        }

        return { primary, additional, warnings };
    }

    /**
     * Generate README for a specific audience
     */
    generateForAudience(audience: ReadmeAudience): ReadmeOutput {
        const sections = getSectionsForConfig(
            this.generatorOptions,
            audience,
            this.options.excludeSections || []
        );

        const content: string[] = [];

        // Add table of contents for non-beginner audiences
        if (this.options.includeToc && audience !== "beginner") {
            content.push(this.generateTableOfContents(sections.map(s => s.id)));
        }

        // Render each section
        for (const section of sections) {
            const sectionContent = section.render(
                this.generatorOptions,
                audience,
                this.context
            );
            if (sectionContent.trim()) {
                content.push(sectionContent);
            }
        }

        // Determine filename
        const filename = this.getFilename(audience);

        return {
            filename,
            content: content.join("\n"),
            audience,
            sections: sections.map(s => s.id),
        };
    }

    /**
     * Generate table of contents
     */
    private generateTableOfContents(sectionIds: SectionId[]): string {
        const tocItems: string[] = [];
        
        for (const id of sectionIds) {
            const section = ALL_SECTIONS.find(s => s.id === id);
            if (section && section.title) {
                const anchor = section.title.toLowerCase()
                    .replace(/[^a-z0-9\s-]/g, "")
                    .replace(/\s+/g, "-");
                tocItems.push(`- [${section.title}](#${anchor})`);
            }
        }

        if (tocItems.length === 0) return "";

        return `
## 📑 Table of Contents

${tocItems.join("\n")}
`;
    }

    /**
     * Get filename based on audience
     */
    private getFilename(audience: ReadmeAudience): string {
        switch (audience) {
            case "beginner":
                return "README-BEGINNER.md";
            case "advanced":
                return "README-ADVANCED.md";
            default:
                return "README.md";
        }
    }

    /**
     * Get all content as a single string (for backward compatibility)
     */
    getContent(): string {
        return this.generate().primary.content;
    }
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Generate README content (simple interface)
 */
export function generateReadme(
    options: GeneratorOptions,
    audience: ReadmeAudience = "standard"
): string {
    const generator = new ReadmeGenerator(options, { audience });
    return generator.getContent();
}

/**
 * Generate all README variants
 */
export function generateAllReadmes(
    options: GeneratorOptions
): ReadmeGenerationResult {
    const generator = new ReadmeGenerator(options, { generateAllAudiences: true });
    return generator.generate();
}

/**
 * Check if a section would be included for given options
 */
export function wouldIncludeSection(
    sectionId: SectionId,
    options: GeneratorOptions,
    audience: ReadmeAudience = "standard"
): boolean {
    const sections = getSectionsForConfig(options, audience);
    return sections.some(s => s.id === sectionId);
}

// ============================================================================
// Export Types
// ============================================================================

export * from "./types";
export * from "./context";
export { ALL_SECTIONS, getSectionsForConfig } from "./sections";
