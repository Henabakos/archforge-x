/**
 * Test Report Generator for ArchForge X Test Harness
 * 
 * Generates human-readable and machine-parseable test reports.
 * Supports multiple output formats for CI integration.
 * 
 * Design Decisions:
 * - Console output uses colors for quick visual scanning
 * - JSON output for programmatic CI integration
 * - Markdown output for GitHub PR comments
 * - All formatters share the same data structure
 */

import fs from "fs-extra";
import path from "path";

// ============================================================================
// Types
// ============================================================================

export type TestStatus = "passed" | "failed" | "skipped" | "timeout";

export interface TestResult {
    configId: string;
    description: string;
    status: TestStatus;
    duration: number;
    phases: {
        generation: PhaseResult;
        install: PhaseResult;
        build: PhaseResult;
        smokeTest: PhaseResult;
        validation: PhaseResult;
    };
    errors: string[];
    warnings: string[];
}

export interface PhaseResult {
    status: TestStatus;
    duration: number;
    error?: string;
}

export interface TestSummary {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    timeout: number;
    totalDuration: number;
    startTime: Date;
    endTime: Date;
    results: TestResult[];
}

export type ReportFormat = "console" | "json" | "markdown" | "junit";

// ============================================================================
// ANSI Colors (for console output without dependencies)
// ============================================================================

const colors = {
    reset: "\x1b[0m",
    bright: "\x1b[1m",
    dim: "\x1b[2m",
    red: "\x1b[31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    magenta: "\x1b[35m",
    cyan: "\x1b[36m",
    white: "\x1b[37m",
    bgRed: "\x1b[41m",
    bgGreen: "\x1b[42m",
};

function colorize(text: string, color: keyof typeof colors): string {
    // Disable colors if not in TTY or NO_COLOR is set
    if (!process.stdout.isTTY || process.env.NO_COLOR) {
        return text;
    }
    return `${colors[color]}${text}${colors.reset}`;
}

// ============================================================================
// Console Reporter
// ============================================================================

/**
 * Generate a colorful console report
 */
export function generateConsoleReport(summary: TestSummary): string {
    const lines: string[] = [];
    const divider = "═".repeat(80);

    // Header
    lines.push("");
    lines.push(colorize(divider, "cyan"));
    lines.push(colorize("  ARCHFORGE X - CONFIGURATION TEST REPORT", "bright"));
    lines.push(colorize(divider, "cyan"));
    lines.push("");

    // Summary stats
    const passRate = ((summary.passed / summary.total) * 100).toFixed(1);
    const statusColor = summary.failed === 0 ? "green" : "red";

    lines.push(colorize("📊 SUMMARY", "bright"));
    lines.push("─".repeat(40));
    lines.push(`   Total:    ${summary.total}`);
    lines.push(`   ${colorize("✓ Passed:", "green")}  ${summary.passed}`);
    lines.push(`   ${colorize("✗ Failed:", "red")}  ${summary.failed}`);
    lines.push(`   ${colorize("⊘ Skipped:", "yellow")} ${summary.skipped}`);
    lines.push(`   ${colorize("⏱ Timeout:", "magenta")} ${summary.timeout}`);
    lines.push("");
    lines.push(`   Pass Rate: ${colorize(`${passRate}%`, statusColor)}`);
    lines.push(`   Duration:  ${formatDuration(summary.totalDuration)}`);
    lines.push("");

    // Failed tests (if any)
    const failedResults = summary.results.filter((r) => r.status === "failed");
    if (failedResults.length > 0) {
        lines.push(colorize("❌ FAILED CONFIGURATIONS", "red"));
        lines.push("─".repeat(40));

        for (const result of failedResults) {
            lines.push("");
            lines.push(`   ${colorize(result.configId, "bright")}`);
            lines.push(`   ${colorize(result.description, "dim")}`);

            // Show which phase failed
            const phases = Object.entries(result.phases);
            for (const [phaseName, phase] of phases) {
                if (phase.status === "failed") {
                    lines.push(`   └─ ${colorize(`${phaseName}: FAILED`, "red")}`);
                    if (phase.error) {
                        const errorLines = phase.error.split("\n").slice(0, 3);
                        for (const errLine of errorLines) {
                            lines.push(`      ${colorize(errLine.substring(0, 70), "dim")}`);
                        }
                    }
                }
            }

            // Show errors
            if (result.errors.length > 0) {
                lines.push(`   Errors:`);
                for (const error of result.errors.slice(0, 5)) {
                    lines.push(`      - ${error}`);
                }
                if (result.errors.length > 5) {
                    lines.push(`      ... and ${result.errors.length - 5} more`);
                }
            }
        }
        lines.push("");
    }

    // Passed tests (brief)
    const passedResults = summary.results.filter((r) => r.status === "passed");
    if (passedResults.length > 0) {
        lines.push(colorize("✅ PASSED CONFIGURATIONS", "green"));
        lines.push("─".repeat(40));

        for (const result of passedResults) {
            const duration = colorize(`(${formatDuration(result.duration)})`, "dim");
            lines.push(`   ${colorize("✓", "green")} ${result.configId} ${duration}`);
        }
        lines.push("");
    }

    // Footer
    lines.push(colorize(divider, "cyan"));
    const finalStatus = summary.failed === 0 ? colorize("ALL TESTS PASSED ✓", "green") : colorize("SOME TESTS FAILED ✗", "red");
    lines.push(`  ${finalStatus}`);
    lines.push(colorize(divider, "cyan"));
    lines.push("");

    return lines.join("\n");
}

// ============================================================================
// JSON Reporter
// ============================================================================

/**
 * Generate a JSON report for programmatic consumption
 */
export function generateJSONReport(summary: TestSummary): string {
    const report = {
        meta: {
            tool: "archforge-x-test-harness",
            version: "1.0.0",
            timestamp: new Date().toISOString(),
        },
        summary: {
            total: summary.total,
            passed: summary.passed,
            failed: summary.failed,
            skipped: summary.skipped,
            timeout: summary.timeout,
            passRate: `${((summary.passed / summary.total) * 100).toFixed(2)}%`,
            duration: summary.totalDuration,
            startTime: summary.startTime.toISOString(),
            endTime: summary.endTime.toISOString(),
        },
        results: summary.results.map((r) => ({
            id: r.configId,
            description: r.description,
            status: r.status,
            duration: r.duration,
            phases: r.phases,
            errors: r.errors,
            warnings: r.warnings,
        })),
    };

    return JSON.stringify(report, null, 2);
}

// ============================================================================
// Markdown Reporter
// ============================================================================

/**
 * Generate a Markdown report suitable for GitHub comments
 */
export function generateMarkdownReport(summary: TestSummary): string {
    const lines: string[] = [];

    // Header
    lines.push("# 🧪 ArchForge X Configuration Test Report");
    lines.push("");

    // Status badge
    const statusEmoji = summary.failed === 0 ? "✅" : "❌";
    const statusText = summary.failed === 0 ? "All tests passed" : `${summary.failed} tests failed`;
    lines.push(`**Status:** ${statusEmoji} ${statusText}`);
    lines.push("");

    // Summary table
    lines.push("## 📊 Summary");
    lines.push("");
    lines.push("| Metric | Count |");
    lines.push("|--------|-------|");
    lines.push(`| Total | ${summary.total} |`);
    lines.push(`| ✅ Passed | ${summary.passed} |`);
    lines.push(`| ❌ Failed | ${summary.failed} |`);
    lines.push(`| ⏭️ Skipped | ${summary.skipped} |`);
    lines.push(`| ⏱️ Timeout | ${summary.timeout} |`);
    lines.push(`| Pass Rate | ${((summary.passed / summary.total) * 100).toFixed(1)}% |`);
    lines.push(`| Duration | ${formatDuration(summary.totalDuration)} |`);
    lines.push("");

    // Failed tests details
    const failedResults = summary.results.filter((r) => r.status === "failed");
    if (failedResults.length > 0) {
        lines.push("## ❌ Failed Configurations");
        lines.push("");
        lines.push("<details>");
        lines.push("<summary>Click to expand failed tests</summary>");
        lines.push("");

        for (const result of failedResults) {
            lines.push(`### \`${result.configId}\``);
            lines.push("");
            lines.push(`> ${result.description}`);
            lines.push("");

            // Phase status table
            lines.push("| Phase | Status | Duration |");
            lines.push("|-------|--------|----------|");
            for (const [phaseName, phase] of Object.entries(result.phases)) {
                const statusIcon = phase.status === "passed" ? "✅" : phase.status === "failed" ? "❌" : "⏭️";
                lines.push(`| ${phaseName} | ${statusIcon} | ${formatDuration(phase.duration)} |`);
            }
            lines.push("");

            // Errors
            if (result.errors.length > 0) {
                lines.push("**Errors:**");
                lines.push("```");
                lines.push(result.errors.slice(0, 10).join("\n"));
                if (result.errors.length > 10) {
                    lines.push(`... and ${result.errors.length - 10} more errors`);
                }
                lines.push("```");
                lines.push("");
            }
        }

        lines.push("</details>");
        lines.push("");
    }

    // Passed tests (collapsed)
    const passedResults = summary.results.filter((r) => r.status === "passed");
    if (passedResults.length > 0) {
        lines.push("## ✅ Passed Configurations");
        lines.push("");
        lines.push("<details>");
        lines.push("<summary>Click to expand passed tests</summary>");
        lines.push("");
        lines.push("| Configuration | Duration |");
        lines.push("|---------------|----------|");
        for (const result of passedResults) {
            lines.push(`| \`${result.configId}\` | ${formatDuration(result.duration)} |`);
        }
        lines.push("");
        lines.push("</details>");
        lines.push("");
    }

    // Footer
    lines.push("---");
    lines.push(`*Generated by ArchForge X Test Harness at ${summary.endTime.toISOString()}*`);

    return lines.join("\n");
}

// ============================================================================
// JUnit XML Reporter
// ============================================================================

/**
 * Generate JUnit XML report for CI systems
 */
export function generateJUnitReport(summary: TestSummary): string {
    const escapeXml = (str: string): string =>
        str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&apos;");

    const lines: string[] = [];

    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push(
        `<testsuites name="ArchForge X Configuration Tests" tests="${summary.total}" failures="${summary.failed}" time="${(summary.totalDuration / 1000).toFixed(3)}">`
    );
    lines.push(
        `  <testsuite name="ConfigurationMatrix" tests="${summary.total}" failures="${summary.failed}" skipped="${summary.skipped}" time="${(summary.totalDuration / 1000).toFixed(3)}">`
    );

    for (const result of summary.results) {
        const timeInSeconds = (result.duration / 1000).toFixed(3);

        if (result.status === "passed") {
            lines.push(`    <testcase name="${escapeXml(result.configId)}" classname="ConfigurationTest" time="${timeInSeconds}"/>`);
        } else if (result.status === "skipped") {
            lines.push(`    <testcase name="${escapeXml(result.configId)}" classname="ConfigurationTest" time="${timeInSeconds}">`);
            lines.push(`      <skipped/>`);
            lines.push(`    </testcase>`);
        } else {
            lines.push(`    <testcase name="${escapeXml(result.configId)}" classname="ConfigurationTest" time="${timeInSeconds}">`);
            lines.push(`      <failure message="${escapeXml(result.errors[0] || "Test failed")}">`);
            lines.push(`        ${escapeXml(result.errors.join("\n"))}`);
            lines.push(`      </failure>`);
            lines.push(`    </testcase>`);
        }
    }

    lines.push("  </testsuite>");
    lines.push("</testsuites>");

    return lines.join("\n");
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Format duration in human-readable format
 */
export function formatDuration(ms: number): string {
    if (ms < 1000) {
        return `${ms}ms`;
    } else if (ms < 60000) {
        return `${(ms / 1000).toFixed(1)}s`;
    } else {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        return `${minutes}m ${seconds}s`;
    }
}

/**
 * Create test summary from results array
 */
export function createSummary(results: TestResult[], startTime: Date): TestSummary {
    return {
        total: results.length,
        passed: results.filter((r) => r.status === "passed").length,
        failed: results.filter((r) => r.status === "failed").length,
        skipped: results.filter((r) => r.status === "skipped").length,
        timeout: results.filter((r) => r.status === "timeout").length,
        totalDuration: results.reduce((acc, r) => acc + r.duration, 0),
        startTime,
        endTime: new Date(),
        results,
    };
}

/**
 * Generate report in specified format
 */
export function generateReport(summary: TestSummary, format: ReportFormat): string {
    switch (format) {
        case "console":
            return generateConsoleReport(summary);
        case "json":
            return generateJSONReport(summary);
        case "markdown":
            return generateMarkdownReport(summary);
        case "junit":
            return generateJUnitReport(summary);
        default:
            throw new Error(`Unknown report format: ${format}`);
    }
}

/**
 * Write report to file
 */
export async function writeReport(
    summary: TestSummary,
    format: ReportFormat,
    outputPath: string
): Promise<void> {
    const content = generateReport(summary, format);
    await fs.ensureDir(path.dirname(outputPath));
    await fs.writeFile(outputPath, content, "utf-8");
}

// ============================================================================
// Export
// ============================================================================

export const reporter = {
    generateConsoleReport,
    generateJSONReport,
    generateMarkdownReport,
    generateJUnitReport,
    generateReport,
    writeReport,
    createSummary,
    formatDuration,
};
