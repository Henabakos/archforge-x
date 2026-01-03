/**
 * Test Harness Index
 * 
 * Central export point for the ArchForge X configuration test harness.
 * Provides programmatic access to all harness components.
 */

// Configuration Matrix
export {
    ConfigurationEntry,
    Language,
    Framework,
    Architecture,
    ORM,
    Database,
    Module,
    FULL_MATRIX,
    SMOKE_MATRIX,
    MATRIX_STATS,
    generateFullMatrix,
    generateSmokeTestMatrix,
    filterByTags,
    getMatrixStats,
    isValidConfiguration,
} from "./matrix";

// Validators
export {
    ValidationResult,
    ValidationError,
    ValidationWarning,
    validateRequiredFiles,
    validateRequiredDirs,
    validateContentPatterns,
    validatePackageJson,
    validateDDDStructure,
    validateCleanStructure,
    validateLayeredStructure,
    validateArchforgeConfig,
    validateProjectStructure,
    validators,
} from "./validators";

// Reporter
export {
    TestResult,
    TestSummary,
    PhaseResult,
    TestStatus,
    ReportFormat,
    generateConsoleReport,
    generateJSONReport,
    generateMarkdownReport,
    generateJUnitReport,
    generateReport,
    writeReport,
    createSummary,
    formatDuration,
    reporter,
} from "./reporter";

// Runner
export {
    TestRunner,
    RunnerOptions,
    RunnerProgress,
    runFullMatrix,
    runSmokeTests,
    runByTags,
} from "./runner";

// CLI (for programmatic usage)
export { main as runCLI, parseArgs } from "./cli";
