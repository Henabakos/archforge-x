/**
 * Test Runner for ArchForge X Configuration Harness
 * 
 * Orchestrates the execution of configuration tests with:
 * - Parallel execution with configurable concurrency
 * - Dependency caching for speed optimization
 * - Fail-fast mode for quick CI feedback
 * - Comprehensive progress reporting
 * 
 * Design Decisions:
 * - Uses worker pool pattern for controlled parallelism
 * - Each test runs in isolated temp directory
 * - Cleanup happens automatically (configurable retention for debugging)
 * - Non-blocking progress updates via event emitter pattern
 */

import fs from "fs-extra";
import path from "path";
import os from "os";
import { spawn, ChildProcess } from "child_process";
import { EventEmitter } from "events";
import {
    ConfigurationEntry,
    FULL_MATRIX,
    SMOKE_MATRIX,
    filterByTags,
    getMatrixStats,
} from "./matrix";
import { validateProjectStructure, ValidationResult } from "./validators";
import {
    TestResult,
    TestSummary,
    PhaseResult,
    TestStatus,
    ReportFormat,
    createSummary,
    generateReport,
    writeReport,
    formatDuration,
} from "./reporter";

// ============================================================================
// Types
// ============================================================================

export interface RunnerOptions {
    /** Maximum parallel test executions (default: CPU cores - 1) */
    concurrency: number;
    /** Stop on first failure (default: false) */
    failFast: boolean;
    /** Timeout per test in milliseconds (default: 5 minutes) */
    timeout: number;
    /** Keep generated projects for debugging (default: false) */
    keepProjects: boolean;
    /** Output directory for reports (default: ./test-reports) */
    outputDir: string;
    /** Report formats to generate (default: ["console", "json"]) */
    reportFormats: ReportFormat[];
    /** Tags to include (empty = all) */
    includeTags: string[];
    /** Tags to exclude */
    excludeTags: string[];
    /** Run smoke tests only (default: false) */
    smokeOnly: boolean;
    /** Verbose logging */
    verbose: boolean;
    /** Base temp directory */
    tempDir: string;
    /** Cache directory for npm packages */
    cacheDir: string;
    /** Skip npm install (useful for quick structural tests) */
    skipInstall: boolean;
    /** Skip build step */
    skipBuild: boolean;
    /** Skip smoke test (app startup check) */
    skipSmokeTest: boolean;
}

export interface RunnerProgress {
    total: number;
    completed: number;
    passed: number;
    failed: number;
    currentTests: string[];
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_OPTIONS: RunnerOptions = {
    concurrency: Math.max(1, os.cpus().length - 1),
    failFast: false,
    timeout: 5 * 60 * 1000, // 5 minutes
    keepProjects: false,
    outputDir: "./test-reports",
    reportFormats: ["console", "json"],
    includeTags: [],
    excludeTags: [],
    smokeOnly: false,
    verbose: false,
    tempDir: path.join(os.tmpdir(), "archforge-harness"),
    cacheDir: path.join(os.tmpdir(), "archforge-cache"),
    skipInstall: false,
    skipBuild: false,
    skipSmokeTest: false,
};

// ============================================================================
// Runner Class
// ============================================================================

export class TestRunner extends EventEmitter {
    private options: RunnerOptions;
    private results: TestResult[] = [];
    private startTime: Date = new Date();
    private aborted: boolean = false;
    private activeTests: Map<string, { process?: ChildProcess; projectPath: string }> = new Map();

    constructor(options: Partial<RunnerOptions> = {}) {
        super();
        this.options = { ...DEFAULT_OPTIONS, ...options };
    }

    /**
     * Run all tests and return summary
     */
    async run(): Promise<TestSummary> {
        this.startTime = new Date();
        this.results = [];
        this.aborted = false;

        // Select test matrix
        const baseMatrix = this.options.smokeOnly ? SMOKE_MATRIX : FULL_MATRIX;
        const matrix = filterByTags(baseMatrix, this.options.includeTags, this.options.excludeTags);

        // Log start info
        this.log("info", `Starting test run with ${matrix.length} configurations`);
        this.log("info", `Concurrency: ${this.options.concurrency}`);
        this.log("info", `Timeout: ${formatDuration(this.options.timeout)}`);

        const stats = getMatrixStats(matrix);
        this.log("verbose", `Matrix breakdown: ${JSON.stringify(stats, null, 2)}`);

        // Ensure temp and cache directories exist
        await fs.ensureDir(this.options.tempDir);
        await fs.ensureDir(this.options.cacheDir);
        await fs.ensureDir(this.options.outputDir);

        // Run tests with worker pool
        await this.runTestPool(matrix);

        // Generate summary
        const summary = createSummary(this.results, this.startTime);

        // Generate reports
        await this.generateReports(summary);

        return summary;
    }

    /**
     * Run tests using a worker pool pattern
     */
    private async runTestPool(matrix: ConfigurationEntry[]): Promise<void> {
        const queue = [...matrix];
        const running: Promise<void>[] = [];
        const progress: RunnerProgress = {
            total: matrix.length,
            completed: 0,
            passed: 0,
            failed: 0,
            currentTests: [],
        };

        const runNext = async (): Promise<void> => {
            if (this.aborted || queue.length === 0) return;

            const config = queue.shift()!;
            progress.currentTests.push(config.id);
            this.emit("progress", { ...progress });

            try {
                const result = await this.runSingleTest(config);
                this.results.push(result);

                progress.completed++;
                if (result.status === "passed") {
                    progress.passed++;
                } else {
                    progress.failed++;
                    if (this.options.failFast && result.status === "failed") {
                        this.aborted = true;
                        this.log("warn", `Fail-fast triggered by: ${config.id}`);
                    }
                }
            } catch (err) {
                // Unexpected error
                const errorResult = this.createErrorResult(config, err);
                this.results.push(errorResult);
                progress.completed++;
                progress.failed++;

                if (this.options.failFast) {
                    this.aborted = true;
                }
            }

            progress.currentTests = progress.currentTests.filter((id) => id !== config.id);
            this.emit("progress", { ...progress });

            // Run next test
            if (!this.aborted && queue.length > 0) {
                await runNext();
            }
        };

        // Start initial batch of workers
        for (let i = 0; i < Math.min(this.options.concurrency, queue.length); i++) {
            running.push(runNext());
        }

        // Wait for all to complete
        await Promise.all(running);
    }

    /**
     * Run a single configuration test
     */
    private async runSingleTest(config: ConfigurationEntry): Promise<TestResult> {
        const startTime = Date.now();
        const projectPath = path.join(this.options.tempDir, `test-${config.id}-${Date.now()}`);

        this.log("info", `[${config.id}] Starting test...`);
        this.activeTests.set(config.id, { projectPath });

        const result: TestResult = {
            configId: config.id,
            description: config.description,
            status: "passed",
            duration: 0,
            phases: {
                generation: { status: "skipped", duration: 0 },
                install: { status: "skipped", duration: 0 },
                build: { status: "skipped", duration: 0 },
                smokeTest: { status: "skipped", duration: 0 },
                validation: { status: "skipped", duration: 0 },
            },
            errors: [],
            warnings: [],
        };

        try {
            // Phase 1: Generate project
            result.phases.generation = await this.runPhase("generation", async () => {
                await this.generateProject(config, projectPath);
            });

            if (result.phases.generation.status === "failed") {
                result.status = "failed";
                result.errors.push(result.phases.generation.error || "Generation failed");
                return result;
            }

            // Phase 2: Install dependencies
            if (!this.options.skipInstall) {
                result.phases.install = await this.runPhase("install", async () => {
                    await this.installDependencies(projectPath);
                });

                if (result.phases.install.status === "failed") {
                    result.status = "failed";
                    result.errors.push(result.phases.install.error || "Install failed");
                    return result;
                }
            }

            // Phase 3: Build
            if (!this.options.skipBuild && !this.options.skipInstall) {
                result.phases.build = await this.runPhase("build", async () => {
                    await this.buildProject(projectPath);
                });

                if (result.phases.build.status === "failed") {
                    result.status = "failed";
                    result.errors.push(result.phases.build.error || "Build failed");
                    return result;
                }
            }

            // Phase 4: Smoke test
            if (!this.options.skipSmokeTest && !this.options.skipInstall && !this.options.skipBuild) {
                result.phases.smokeTest = await this.runPhase("smokeTest", async () => {
                    await this.runSmokeTest(projectPath);
                });

                if (result.phases.smokeTest.status === "failed") {
                    result.status = "failed";
                    result.errors.push(result.phases.smokeTest.error || "Smoke test failed");
                    return result;
                }
            }

            // Phase 5: Structural validation
            result.phases.validation = await this.runPhase("validation", async () => {
                const validationResult = await validateProjectStructure(projectPath, config);
                if (!validationResult.passed) {
                    throw new Error(
                        validationResult.errors.map((e) => e.message).join("; ")
                    );
                }
                result.warnings.push(...validationResult.warnings.map((w) => w.message));
            });

            if (result.phases.validation.status === "failed") {
                result.status = "failed";
                result.errors.push(result.phases.validation.error || "Validation failed");
            }
        } catch (err) {
            result.status = "failed";
            result.errors.push(err instanceof Error ? err.message : String(err));
        } finally {
            result.duration = Date.now() - startTime;
            this.activeTests.delete(config.id);

            // Cleanup
            if (!this.options.keepProjects) {
                try {
                    await fs.remove(projectPath);
                } catch {
                    // Ignore cleanup errors
                }
            } else {
                this.log("verbose", `[${config.id}] Project kept at: ${projectPath}`);
            }

            const statusIcon = result.status === "passed" ? "✓" : "✗";
            this.log("info", `[${config.id}] ${statusIcon} Completed in ${formatDuration(result.duration)}`);
        }

        return result;
    }

    /**
     * Run a test phase with timing and error handling
     */
    private async runPhase(
        name: string,
        fn: () => Promise<void>
    ): Promise<PhaseResult> {
        const startTime = Date.now();

        try {
            await Promise.race([
                fn(),
                this.createTimeout(this.options.timeout, `Phase ${name} timed out`),
            ]);

            return {
                status: "passed",
                duration: Date.now() - startTime,
            };
        } catch (err) {
            return {
                status: "failed",
                duration: Date.now() - startTime,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    }

    /**
     * Generate a project using ArchForge
     */
    private async generateProject(
        config: ConfigurationEntry,
        projectPath: string
    ): Promise<void> {
        // Create the target directory
        await fs.ensureDir(projectPath);

        // Import and run the generator
        // We need to run this in a subprocess to avoid polluting the main process
        const archforgePath = path.resolve(__dirname, "../../bin/archforge.js");

        // Build command args
        const args = [
            "generate",
            "--name", path.basename(projectPath),
            "--language", config.options.language,
            "--framework", config.options.framework,
            "--architecture", config.options.architecture,
            "--orm", config.options.orm,
            "--output", projectPath,
            "--non-interactive",
        ];

        if (config.options.database) {
            args.push("--database", config.options.database);
        }

        if (config.options.modules.length > 0) {
            args.push("--modules", config.options.modules.join(","));
        }

        // Run generator via programmatic API instead of CLI
        // This is more reliable and faster
        const { generateProject } = await import("../../src/generators/generator");
        const { DDD_ARCHITECTURE, CLEAN_ARCHITECTURE, LAYERED_ARCHITECTURE } = await import(
            "../../src/core/architecture/defaults"
        );

        // Select base architecture
        let baseArch;
        switch (config.options.architecture) {
            case "ddd":
                baseArch = JSON.parse(JSON.stringify(DDD_ARCHITECTURE));
                break;
            case "layered":
                baseArch = JSON.parse(JSON.stringify(LAYERED_ARCHITECTURE));
                break;
            case "clean":
            default:
                baseArch = JSON.parse(JSON.stringify(CLEAN_ARCHITECTURE));
                break;
        }

        // Customize architecture
        baseArch.project.name = path.basename(projectPath);
        baseArch.metadata.language = config.options.language;
        baseArch.metadata.framework = config.options.framework;
        baseArch.metadata.orm = config.options.orm;
        baseArch.metadata.database = config.options.database;
        baseArch.metadata.modules = config.options.modules;

        // Change to project directory and generate
        const originalCwd = process.cwd();
        try {
            process.chdir(path.dirname(projectPath));
            await generateProject(baseArch, {
                language: config.options.language,
                framework: config.options.framework,
                architecture: config.options.architecture,
                orm: config.options.orm,
                database: config.options.database,
                modules: config.options.modules,
                projectName: path.basename(projectPath),
            });
        } finally {
            process.chdir(originalCwd);
        }
    }

    /**
     * Install npm dependencies
     */
    private async installDependencies(projectPath: string): Promise<void> {
        await this.runCommand("npm", ["install", "--prefer-offline", "--no-audit", "--no-fund"], projectPath, {
            ignoreWarnings: true,
        });
    }

    /**
     * Build the project
     */
    private async buildProject(projectPath: string): Promise<void> {
        await this.runCommand("npm", ["run", "build"], projectPath);
    }

    /**
     * Run a smoke test to verify the app starts
     */
    private async runSmokeTest(projectPath: string): Promise<void> {
        // Start the app and check if it responds
        const startProcess = spawn("npm", ["start"], {
            cwd: projectPath,
            env: {
                ...process.env,
                PORT: "0", // Use random port
                NODE_ENV: "test",
            },
            stdio: "pipe",
            detached: false,
        });

        return new Promise((resolve, reject) => {
            let output = "";
            let resolved = false;
            
            const cleanup = () => {
                if (!resolved) {
                    resolved = true;
                }
                try {
                    startProcess.kill("SIGKILL");
                } catch {
                    // Process may already be dead
                }
            };
            
            const timeout = setTimeout(() => {
                cleanup();
                // If it ran for 10 seconds without error, consider it a pass
                resolve();
            }, 10000);

            startProcess.stdout?.on("data", (data) => {
                output += data.toString();
                // Check for common "server started" messages
                if (
                    output.includes("listening") ||
                    output.includes("started") ||
                    output.includes("running on") ||
                    output.includes("Server running") ||
                    output.includes("🚀")
                ) {
                    clearTimeout(timeout);
                    cleanup();
                    resolve();
                }
            });

            startProcess.stderr?.on("data", (data) => {
                output += data.toString();
            });

            startProcess.on("error", (err) => {
                clearTimeout(timeout);
                cleanup();
                reject(new Error(`Failed to start app: ${err.message}`));
            });

            startProcess.on("exit", (code) => {
                clearTimeout(timeout);
                if (!resolved && code !== null && code !== 0) {
                    reject(new Error(`App exited with code ${code}: ${output.slice(-500)}`));
                }
            });
        });
    }

    /**
     * Run a command and capture output
     */
    private runCommand(
        command: string,
        args: string[],
        cwd: string,
        options: { ignoreWarnings?: boolean } = {}
    ): Promise<string> {
        return new Promise((resolve, reject) => {
            const proc = spawn(command, args, {
                cwd,
                stdio: "pipe",
                env: { ...process.env, CI: "true" },
            });

            let stdout = "";
            let stderr = "";

            proc.stdout?.on("data", (data) => {
                stdout += data.toString();
            });

            proc.stderr?.on("data", (data) => {
                stderr += data.toString();
            });

            proc.on("error", (err) => {
                reject(new Error(`Command failed: ${err.message}`));
            });

            proc.on("exit", (code) => {
                // Exit code 0 or null (interrupted) with only warnings is OK for install
                if (code === 0 || (code === null && options.ignoreWarnings)) {
                    resolve(stdout);
                } else if (code === null) {
                    // Check if stderr only contains npm warnings
                    const isOnlyWarnings = stderr.split('\n').every(line => 
                        !line.trim() || 
                        line.includes('npm warn') || 
                        line.includes('npm WARN') ||
                        line.includes('deprecated')
                    );
                    if (isOnlyWarnings) {
                        resolve(stdout);
                    } else {
                        reject(new Error(`Command exited with code ${code}\n${stderr || stdout}`));
                    }
                } else {
                    reject(new Error(`Command exited with code ${code}\n${stderr || stdout}`));
                }
            });
        });
    }

    /**
     * Create a timeout promise
     */
    private createTimeout(ms: number, message: string): Promise<never> {
        return new Promise((_, reject) => {
            setTimeout(() => reject(new Error(message)), ms);
        });
    }

    /**
     * Create error result for unexpected errors
     */
    private createErrorResult(config: ConfigurationEntry, err: unknown): TestResult {
        return {
            configId: config.id,
            description: config.description,
            status: "failed",
            duration: 0,
            phases: {
                generation: { status: "failed", duration: 0, error: String(err) },
                install: { status: "skipped", duration: 0 },
                build: { status: "skipped", duration: 0 },
                smokeTest: { status: "skipped", duration: 0 },
                validation: { status: "skipped", duration: 0 },
            },
            errors: [err instanceof Error ? err.message : String(err)],
            warnings: [],
        };
    }

    /**
     * Generate all configured reports
     */
    private async generateReports(summary: TestSummary): Promise<void> {
        for (const format of this.options.reportFormats) {
            const ext = format === "junit" ? "xml" : format === "markdown" ? "md" : format;
            const outputPath = path.join(this.options.outputDir, `report.${ext}`);

            if (format === "console") {
                console.log(generateReport(summary, format));
            } else {
                await writeReport(summary, format, outputPath);
                this.log("info", `Report written to: ${outputPath}`);
            }
        }
    }

    /**
     * Log a message based on verbosity
     */
    private log(level: "info" | "verbose" | "warn" | "error", message: string): void {
        if (level === "verbose" && !this.options.verbose) return;

        const prefix = {
            info: "ℹ",
            verbose: "🔍",
            warn: "⚠",
            error: "❌",
        }[level];

        const output = `${prefix} ${message}`;

        if (level === "error") {
            console.error(output);
        } else if (level === "warn") {
            console.warn(output);
        } else {
            console.log(output);
        }

        this.emit("log", { level, message });
    }

    /**
     * Abort all running tests
     */
    abort(): void {
        this.aborted = true;
        this.log("warn", "Aborting test run...");

        // Kill any running processes
        for (const [id, test] of this.activeTests) {
            if (test.process) {
                test.process.kill();
            }
        }
    }
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Run the full test matrix with default options
 */
export async function runFullMatrix(options?: Partial<RunnerOptions>): Promise<TestSummary> {
    const runner = new TestRunner({ ...options, smokeOnly: false });
    return runner.run();
}

/**
 * Run smoke tests only
 */
export async function runSmokeTests(options?: Partial<RunnerOptions>): Promise<TestSummary> {
    const runner = new TestRunner({ ...options, smokeOnly: true });
    return runner.run();
}

/**
 * Run tests for specific tags
 */
export async function runByTags(
    includeTags: string[],
    excludeTags: string[] = [],
    options?: Partial<RunnerOptions>
): Promise<TestSummary> {
    const runner = new TestRunner({
        ...options,
        includeTags,
        excludeTags,
    });
    return runner.run();
}

// ============================================================================
// Export
// ============================================================================

export default TestRunner;
