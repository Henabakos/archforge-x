/**
 * Test Harness CLI Entry Point
 * 
 * Provides a command-line interface for running configuration tests.
 * Designed to be used both locally and in CI environments.
 * 
 * Usage:
 *   npx ts-node tests/harness/cli.ts [options]
 * 
 * Options:
 *   --smoke          Run smoke tests only (quick subset)
 *   --full           Run full matrix (all combinations)
 *   --tags <tags>    Filter by comma-separated tags
 *   --exclude <tags> Exclude comma-separated tags
 *   --concurrency <n> Set parallel test limit
 *   --fail-fast      Stop on first failure
 *   --keep           Keep generated projects for debugging
 *   --verbose        Enable verbose logging
 *   --timeout <ms>   Set per-test timeout
 *   --skip-install   Skip npm install phase
 *   --skip-build     Skip build phase
 *   --skip-smoke     Skip smoke test phase
 *   --output <dir>   Set output directory for reports
 *   --format <fmt>   Report format (console,json,markdown,junit)
 *   --help           Show this help message
 */

import TestRunner, { RunnerOptions, RunnerProgress } from "./runner";
import { FULL_MATRIX, SMOKE_MATRIX, getMatrixStats } from "./matrix";
import { ReportFormat, formatDuration } from "./reporter";

// ============================================================================
// Argument Parsing
// ============================================================================

interface CLIArgs {
    smoke: boolean;
    full: boolean;
    tags: string[];
    exclude: string[];
    concurrency: number;
    failFast: boolean;
    keep: boolean;
    verbose: boolean;
    timeout: number;
    skipInstall: boolean;
    skipBuild: boolean;
    skipSmoke: boolean;
    output: string;
    formats: ReportFormat[];
    help: boolean;
    listConfigs: boolean;
    dryRun: boolean;
}

function parseArgs(args: string[]): CLIArgs {
    const result: CLIArgs = {
        smoke: false,
        full: false,
        tags: [],
        exclude: [],
        concurrency: 0, // 0 = use default
        failFast: false,
        keep: false,
        verbose: false,
        timeout: 0, // 0 = use default
        skipInstall: false,
        skipBuild: false,
        skipSmoke: false,
        output: "",
        formats: [],
        help: false,
        listConfigs: false,
        dryRun: false,
    };

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        switch (arg) {
            case "--smoke":
            case "-s":
                result.smoke = true;
                break;
            case "--full":
            case "-f":
                result.full = true;
                break;
            case "--tags":
            case "-t":
                result.tags = args[++i]?.split(",").map((t) => t.trim()) || [];
                break;
            case "--exclude":
            case "-e":
                result.exclude = args[++i]?.split(",").map((t) => t.trim()) || [];
                break;
            case "--concurrency":
            case "-c":
                result.concurrency = parseInt(args[++i] || "0", 10);
                break;
            case "--fail-fast":
            case "--failfast":
                result.failFast = true;
                break;
            case "--keep":
            case "-k":
                result.keep = true;
                break;
            case "--verbose":
            case "-v":
                result.verbose = true;
                break;
            case "--timeout":
                result.timeout = parseInt(args[++i] || "0", 10);
                break;
            case "--skip-install":
                result.skipInstall = true;
                break;
            case "--skip-build":
                result.skipBuild = true;
                break;
            case "--skip-smoke":
                result.skipSmoke = true;
                break;
            case "--output":
            case "-o":
                result.output = args[++i] || "";
                break;
            case "--format":
                result.formats = args[++i]?.split(",").map((f) => f.trim() as ReportFormat) || [];
                break;
            case "--help":
            case "-h":
                result.help = true;
                break;
            case "--list":
            case "-l":
                result.listConfigs = true;
                break;
            case "--dry-run":
            case "-n":
                result.dryRun = true;
                break;
        }
    }

    return result;
}

// ============================================================================
// Help Text
// ============================================================================

function showHelp(): void {
    console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║            ARCHFORGE X - CONFIGURATION TEST HARNESS                           ║
╚══════════════════════════════════════════════════════════════════════════════╝

USAGE:
  npx ts-node tests/harness/cli.ts [options]

TEST MODES:
  --smoke, -s        Run smoke tests only (quick subset, ~10 configs)
  --full, -f         Run full matrix (all valid combinations)
  --tags <tags>      Filter by comma-separated tags (e.g., "ts,express")
  --exclude <tags>   Exclude comma-separated tags

EXECUTION OPTIONS:
  --concurrency <n>  Number of parallel tests (default: CPU cores - 1)
  --fail-fast        Stop immediately on first failure
  --timeout <ms>     Per-test timeout in milliseconds (default: 300000)
  --keep, -k         Keep generated projects for debugging
  --verbose, -v      Enable verbose logging

SKIP PHASES:
  --skip-install     Skip npm install phase
  --skip-build       Skip build phase
  --skip-smoke       Skip app startup smoke test

OUTPUT OPTIONS:
  --output <dir>     Output directory for reports (default: ./test-reports)
  --format <fmt>     Report formats: console,json,markdown,junit (comma-separated)

UTILITY:
  --list, -l         List all configurations without running tests
  --dry-run, -n      Show what would be tested without running
  --help, -h         Show this help message

EXAMPLES:
  # Run smoke tests
  npx ts-node tests/harness/cli.ts --smoke

  # Run full matrix with 4 parallel tests
  npx ts-node tests/harness/cli.ts --full --concurrency 4

  # Run only TypeScript Express configurations
  npx ts-node tests/harness/cli.ts --tags ts,express

  # Quick structural validation (skip install/build)
  npx ts-node tests/harness/cli.ts --smoke --skip-install

  # Generate JUnit report for CI
  npx ts-node tests/harness/cli.ts --smoke --format junit --output ./reports

TAGS:
  Languages:    ts, js
  Frameworks:   express, nestjs
  Architectures: ddd, clean, layered
  ORMs:         prisma, typeorm, none
  Databases:    postgresql, mysql, sqlite, mongodb
  Features:     auth, docker, ci
  Special:      smoke (smoke test subset)
`);
}

// ============================================================================
// List Configurations
// ============================================================================

function listConfigurations(smoke: boolean, tags: string[], exclude: string[]): void {
    const { filterByTags } = require("./matrix");
    const baseMatrix = smoke ? SMOKE_MATRIX : FULL_MATRIX;
    const matrix = filterByTags(baseMatrix, tags, exclude);

    console.log("\n📋 Configuration Matrix\n");
    console.log(`Total: ${matrix.length} configurations\n`);

    // Group by framework
    const byFramework: Record<string, typeof matrix> = {};
    for (const config of matrix) {
        const fw = config.options.framework;
        if (!byFramework[fw]) byFramework[fw] = [];
        byFramework[fw].push(config);
    }

    for (const [framework, configs] of Object.entries(byFramework)) {
        console.log(`\n${framework.toUpperCase()} (${configs.length})`);
        console.log("─".repeat(60));

        for (const config of configs) {
            const tags = [
                config.options.architecture,
                config.options.orm,
                config.options.database || "no-db",
                ...config.options.modules,
            ].join(", ");
            console.log(`  ${config.id}`);
            console.log(`    └─ ${tags}`);
        }
    }

    // Stats
    const stats = getMatrixStats(matrix);
    console.log("\n📊 Statistics");
    console.log("─".repeat(40));
    console.log(`  By Language:     ${JSON.stringify(stats.byLanguage)}`);
    console.log(`  By Framework:    ${JSON.stringify(stats.byFramework)}`);
    console.log(`  By Architecture: ${JSON.stringify(stats.byArchitecture)}`);
    console.log(`  By ORM:          ${JSON.stringify(stats.byOrm)}`);
    console.log(`  Est. Total Time: ${formatDuration(stats.estimatedTotalTime * 1000)}`);
}

// ============================================================================
// Progress Display
// ============================================================================

function createProgressDisplay(): (progress: RunnerProgress) => void {
    let lastLine = "";

    return (progress: RunnerProgress) => {
        const percent = ((progress.completed / progress.total) * 100).toFixed(0);
        const bar = createProgressBar(progress.completed, progress.total, 30);
        const status = `[${progress.passed}✓ ${progress.failed}✗]`;

        const line = `\r${bar} ${percent}% ${status} Running: ${progress.currentTests.slice(0, 2).join(", ")}${progress.currentTests.length > 2 ? "..." : ""}`;

        // Clear previous line if new one is shorter
        if (line.length < lastLine.length) {
            process.stdout.write("\r" + " ".repeat(lastLine.length));
        }

        process.stdout.write(line);
        lastLine = line;
    };
}

function createProgressBar(current: number, total: number, width: number): string {
    const filled = Math.round((current / total) * width);
    const empty = width - filled;
    return `[${"█".repeat(filled)}${"░".repeat(empty)}]`;
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
    const args = parseArgs(process.argv.slice(2));

    if (args.help) {
        showHelp();
        process.exit(0);
    }

    if (args.listConfigs || args.dryRun) {
        listConfigurations(args.smoke, args.tags, args.exclude);
        process.exit(0);
    }

    // Default to smoke tests if neither specified
    const smokeOnly = args.smoke || !args.full;

    // Build runner options
    const options: Partial<RunnerOptions> = {
        smokeOnly,
        failFast: args.failFast,
        keepProjects: args.keep,
        verbose: args.verbose,
        includeTags: args.tags,
        excludeTags: args.exclude,
        skipInstall: args.skipInstall,
        skipBuild: args.skipBuild,
        skipSmokeTest: args.skipSmoke,
    };

    if (args.concurrency > 0) {
        options.concurrency = args.concurrency;
    }

    if (args.timeout > 0) {
        options.timeout = args.timeout;
    }

    if (args.output) {
        options.outputDir = args.output;
    }

    if (args.formats.length > 0) {
        options.reportFormats = args.formats;
    }

    // Create and run
    const runner = new TestRunner(options);

    // Progress display
    if (process.stdout.isTTY && !args.verbose) {
        const updateProgress = createProgressDisplay();
        runner.on("progress", updateProgress);

        // Clear progress line before final output
        runner.on("log", () => {
            process.stdout.write("\r" + " ".repeat(100) + "\r");
        });
    }

    // Handle SIGINT gracefully
    process.on("SIGINT", () => {
        console.log("\n\nReceived SIGINT, aborting...");
        runner.abort();
    });

    // Run tests
    console.log("\n🧪 ArchForge X Configuration Test Harness\n");

    try {
        const summary = await runner.run();

        // Exit with appropriate code
        process.exit(summary.failed > 0 ? 1 : 0);
    } catch (err) {
        console.error("Fatal error:", err);
        process.exit(2);
    }
}

// Run if executed directly
if (require.main === module) {
    main();
}

export { main, parseArgs };
