# ArchForge X Configuration Test Harness

A comprehensive testing framework for validating all supported configuration combinations of the ArchForge X project generator.

## Overview

The test harness ensures that every valid configuration combination produces a working project by:

1. **Generating** projects with each configuration
2. **Installing** dependencies
3. **Building** the TypeScript/JavaScript code
4. **Smoke testing** that the application starts
5. **Validating** the folder structure and required files

## Quick Start

```bash
# Run smoke tests (quick subset of ~10 configurations)
npm run harness:smoke

# Run structural validation only (no install/build)
npm run harness:quick

# List all configurations without running tests
npm run harness:list

# Run full matrix (all valid combinations)
npm run harness:full
```

## Architecture

```
tests/harness/
├── index.ts       # Central exports
├── matrix.ts      # Configuration matrix & constraints
├── validators.ts  # Structural validation utilities
├── reporter.ts    # Report generation (console, JSON, MD, JUnit)
├── runner.ts      # Test orchestration with parallelism
└── cli.ts         # Command-line interface
```

## Configuration Matrix

The matrix is generated from all valid combinations of:

| Option | Values |
|--------|--------|
| Language | `ts`, `js` |
| Framework | `express`, `nestjs` |
| Architecture | `ddd`, `clean`, `layered` |
| ORM | `prisma`, `typeorm`, `none` |
| Database | `postgresql`, `mysql`, `sqlite`, `mongodb` |
| Modules | `auth`, `docker`, `ci` (any combination) |

### Constraints

Invalid combinations are prevented automatically:

- **MongoDB** only works with **TypeORM** (Prisma has limited MongoDB support)
- **ORM: none** excludes database selection
- **Auth module** requires an ORM for user storage

### Matrix Statistics

- **Full Matrix**: ~1,200+ configurations
- **Smoke Matrix**: ~10 carefully selected configurations
- **Estimated Full Run**: 8-12 hours (depending on hardware)
- **Estimated Smoke Run**: 15-30 minutes

## CLI Usage

```bash
npx ts-node tests/harness/cli.ts [options]
```

### Options

| Option | Description |
|--------|-------------|
| `--smoke`, `-s` | Run smoke tests only |
| `--full`, `-f` | Run full matrix |
| `--tags <tags>` | Filter by comma-separated tags |
| `--exclude <tags>` | Exclude comma-separated tags |
| `--concurrency <n>` | Parallel test limit (default: CPU cores - 1) |
| `--fail-fast` | Stop on first failure |
| `--keep`, `-k` | Keep generated projects for debugging |
| `--verbose`, `-v` | Enable detailed logging |
| `--timeout <ms>` | Per-test timeout (default: 5 minutes) |
| `--skip-install` | Skip npm install phase |
| `--skip-build` | Skip build phase |
| `--skip-smoke` | Skip app startup test |
| `--output <dir>` | Report output directory |
| `--format <fmt>` | Report formats (console, json, markdown, junit) |
| `--list`, `-l` | List configurations without running |
| `--dry-run`, `-n` | Show what would run |

### Examples

```bash
# Run only TypeScript Express configurations
npx ts-node tests/harness/cli.ts --tags ts,express

# Run NestJS with Prisma, excluding auth
npx ts-node tests/harness/cli.ts --tags nestjs,prisma --exclude auth

# Run with 4 parallel tests and fail on first error
npx ts-node tests/harness/cli.ts --smoke --concurrency 4 --fail-fast

# Generate JUnit report for CI
npx ts-node tests/harness/cli.ts --smoke --format junit --output ./reports

# Quick structural validation (no install/build)
npx ts-node tests/harness/cli.ts --full --skip-install --concurrency 8
```

## Programmatic API

```typescript
import {
  TestRunner,
  runSmokeTests,
  runFullMatrix,
  runByTags,
  FULL_MATRIX,
  SMOKE_MATRIX,
} from './tests/harness';

// Run smoke tests
const summary = await runSmokeTests({
  concurrency: 4,
  verbose: true,
});

console.log(`Passed: ${summary.passed}/${summary.total}`);

// Run specific tags
const results = await runByTags(['ts', 'nestjs'], ['mongodb']);

// Custom runner with events
const runner = new TestRunner({
  smokeOnly: true,
  failFast: true,
});

runner.on('progress', (progress) => {
  console.log(`${progress.completed}/${progress.total} complete`);
});

await runner.run();
```

## Report Formats

### Console (Default)
Colorful terminal output with pass/fail summary and error details.

### JSON
Machine-readable format for programmatic processing:
```json
{
  "meta": { "tool": "archforge-x-test-harness", "version": "1.0.0" },
  "summary": { "total": 10, "passed": 9, "failed": 1 },
  "results": [...]
}
```

### Markdown
GitHub-friendly format suitable for PR comments with collapsible sections.

### JUnit XML
Standard format for CI systems (Jenkins, GitHub Actions, etc.):
```xml
<testsuites name="ArchForge X Configuration Tests">
  <testsuite name="ConfigurationMatrix">
    <testcase name="ts_express_ddd_prisma_postgresql_base"/>
  </testsuite>
</testsuites>
```

## CI Integration

### GitHub Actions

```yaml
name: Configuration Tests

on:
  push:
    branches: [main]
  pull_request:

jobs:
  harness:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run smoke tests
        run: npm run harness:ci
      
      - name: Upload test report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: test-reports
          path: test-reports/
      
      - name: Publish JUnit Report
        if: always()
        uses: mikepenz/action-junit-report@v4
        with:
          report_paths: 'test-reports/report.xml'
```

## Extending the Matrix

### Adding a New Framework

1. Add the framework to `matrix.ts`:
```typescript
export type Framework = "express" | "nestjs" | "fastify"; // Add new
const FRAMEWORKS: Framework[] = ["express", "nestjs", "fastify"];
```

2. Add expected files in `FRAMEWORK_FILES`:
```typescript
const FRAMEWORK_FILES: Record<Framework, string[]> = {
  express: ["src/app.ts"],
  nestjs: ["src/main.ts", "src/app.module.ts"],
  fastify: ["src/app.ts", "src/server.ts"],
};
```

3. Add any new constraints if needed.

### Adding a New Constraint

```typescript
const myConstraint: ConstraintFn = (entry) => {
  // Return true if valid, false if invalid
  if (entry.options.framework === "fastify") {
    return entry.options.orm !== "typeorm"; // Example: Fastify + TypeORM invalid
  }
  return true;
};

const CONSTRAINTS: ConstraintFn[] = [
  // ... existing
  myConstraint,
];
```

## Troubleshooting

### Tests timing out
- Increase timeout: `--timeout 600000` (10 minutes)
- Reduce concurrency: `--concurrency 2`
- Check network for slow npm installs

### Keeping projects for debugging
```bash
npm run harness:smoke -- --keep --verbose
# Projects are kept in /tmp/archforge-harness/
```

### Memory issues
- Reduce concurrency to limit parallel Node processes
- Clear temp directory: `rm -rf /tmp/archforge-harness`

### Specific configuration fails
```bash
# Run just that configuration
npm run harness -- --tags ts,express,ddd,prisma,postgresql --keep
```

## Design Decisions

1. **Worker Pool Pattern**: Controlled parallelism prevents resource exhaustion while maximizing throughput.

2. **Phase-Based Testing**: Each test runs through discrete phases (generate → install → build → smoke → validate), allowing partial results on failure.

3. **Constraint-Based Matrix**: Invalid combinations are prevented at the data level, not runtime, ensuring the matrix is always valid.

4. **Event-Driven Progress**: The runner emits events for progress tracking without blocking, enabling real-time UI updates.

5. **Multiple Report Formats**: Console for local dev, JSON for scripting, Markdown for PRs, JUnit for CI systems.

6. **Deterministic Tests**: Fixed configurations, isolated temp directories, and cleanup ensure reproducible results.
