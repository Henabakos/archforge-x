/**
 * Package Versions Configuration
 * 
 * Centralized package version management for all generators.
 * Uses caret (^) ranges to allow minor and patch updates.
 * 
 * Update these versions periodically to ensure generated projects use latest packages.
 */

export const NodePackageVersions = {
    // Core Express dependencies
    express: "^4.21.1",
    "express-async-errors": "^3.1.2",
    cors: "^2.8.5",
    dotenv: "^16.4.7",
    helmet: "^8.0.0",
    morgan: "^1.10.1",
    winston: "^3.15.0",
    uuid: "^11.0.3",
    zod: "^3.24.1",
    ioredis: "^5.4.2",
    "http-status-codes": "^2.3.0",

    // NestJS
    "@nestjs/common": "^10.4.8",
    "@nestjs/core": "^10.4.8",
    "@nestjs/platform-express": "^10.4.8",
    "@nestjs/config": "^3.3.0",
    "@nestjs/terminus": "^10.2.3",
    "@nestjs/cli": "^10.4.5",
    "@nestjs/schematics": "^10.1.2",
    "@nestjs/testing": "^10.4.8",

    // Next.js
    next: "^15.1.5",
    react: "^19.0.0",
    "react-dom": "^19.0.0",

    // TypeScript & Build tools
    typescript: "^5.7.2",
    "ts-node-dev": "^2.0.0",
    "ts-node": "^10.9.2",
    "ts-loader": "^9.5.1",
    "tsconfig-paths": "^4.2.0",
    "ts-jest": "^29.2.5",

    // Testing
    jest: "^29.7.0",
    "@types/jest": "^29.5.14",
    "supertest": "^7.0.0",

    // Linting & Formatting
    eslint: "^9.18.0",
    "@typescript-eslint/eslint-plugin": "^8.18.2",
    "@typescript-eslint/parser": "^8.18.2",
    "eslint-plugin-import": "^2.31.0",
    "eslint-config-prettier": "^9.1.0",
    "eslint-plugin-prettier": "^6.0.0",
    prettier: "^3.4.2",
    "eslint-config-next": "^15.1.5",

    // Type definitions
    "@types/express": "^5.0.0",
    "@types/cors": "^2.8.17",
    "@types/node": "^22.10.5",
    "@types/morgan": "^1.9.9",
    "@types/uuid": "^10.0.0",
    "@types/react": "^19.0.6",
    "@types/react-dom": "^19.0.2",
    "@types/supertest": "^6.0.2",

    // ORM & Database
    "@prisma/client": "^6.1.0",
    prisma: "^6.1.0",
    typeorm: "^0.3.20",
    "reflect-metadata": "^0.2.2",

    // Utilities
    rxjs: "^7.8.1",
    "class-validator": "^0.14.1",
    "class-transformer": "^0.5.1",
    "source-map-support": "^0.5.21",

    // Logging
    pino: "^10.3.1",
    "pino-pretty": "^13.0.0",
    "nestjs-pino": "^4.1.0",
    "pino-http": "^10.0.0",
} as const;

export const PythonPackageVersions = {
    // FastAPI
    fastapi: "^0.115.6",
    uvicorn: "^0.34.0",
    pydantic: "^2.10.3",
    "python-dotenv": "^1.0.1",

    // Django
    django: "^5.1.5",
    djangorestframework: "^3.15.2",
    "django-structlog": "^5.4.0",
    "dj-database-url": "^2.2.0",

    // Database drivers
    "psycopg2-binary": "^2.9.10",
    mysqlclient: "^2.2.4",

    // Utilities
    structlog: "^24.4.0",
    "asgi-correlation-id": "^5.0.0",
    "import-linter": "^1.10.0",

    // SQLAlchemy (if used)
    sqlalchemy: "^2.0.36",
} as const;

export const GoPackageVersions = {
    gin: "^1.10.0",
    godotenv: "^1.5.1",
    gorm: "^1.25.10",
    "gorm.io/driver/postgres": "^1.5.9",
    "gorm.io/driver/mysql": "^1.5.7",
    "gorm.io/driver/sqlite": "^1.5.6",
} as const;

/**
 * Get package version with caret range
 * Falls back to "*" if version not found (allows latest)
 */
export function getPackageVersion(
    packageName: string,
    type: "node" | "python" | "go" = "node"
): string {
    const versions =
        type === "node"
            ? NodePackageVersions
            : type === "python"
            ? PythonPackageVersions
            : GoPackageVersions;

    const version = (versions as Record<string, string>)[packageName];
    return version || "*";
}

/**
 * Helper to create dependencies object with latest versions
 */
export function createDependencies(
    packages: string[],
    type: "node" | "python" | "go" = "node"
): Record<string, string> {
    const deps: Record<string, string> = {};
    for (const pkg of packages) {
        deps[pkg] = getPackageVersion(pkg, type);
    }
    return deps;
}

