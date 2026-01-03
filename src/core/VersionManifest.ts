export const NodePackageVersions = {
    // Core Express dependencies
    express: "4.21.2",
    "express-async-errors": "3.1.1", // fixed version
    cors: "2.8.5",
    dotenv: "16.4.5",
    helmet: "8.0.0",
    morgan: "1.10.0",
    winston: "3.13.0",
    uuid: "9.0.1",
    zod: "3.23.8",
    "http-status-codes": "2.3.0",

    // Authentication
    jsonwebtoken: "^9.0.2",
    bcrypt: "^5.1.1",
    "@types/jsonwebtoken": "^9.0.6",
    "@types/bcrypt": "^5.0.2",
    "passport-jwt": "^4.0.1",
    "@types/passport-jwt": "^4.0.1",
    "@nestjs/jwt": "^10.2.0",
    "@nestjs/passport": "^10.0.3",
    passport: "^0.7.0",

    // NestJS (v11)
    "@nestjs/common": "^11.0.0",
    "@nestjs/core": "^11.0.0",
    "@nestjs/platform-express": "^11.0.0",
    "@nestjs/config": "^4.0.0",
    "@nestjs/terminus": "^11.0.0",
    "@nestjs/cli": "^11.0.0",
    "@nestjs/schematics": "^11.0.0",
    "@nestjs/testing": "^11.0.0",

    // TypeScript & Tooling
    typescript: "5.5.4", // pinned to working version
    "ts-node": "^10.9.2",
    "ts-loader": "^9.5.1",
    "tsconfig-paths": "^4.2.0",
    "ts-jest": "29.2.2", // pinned
    "ts-node-dev": "2.0.0", // pinned

    // Testing
    jest: "29.7.0",
    "@types/jest": "29.5.12",
    supertest: "^7.0.0",
    "@types/supertest": "^6.0.2",

    // Linting & Formatting (v9+)
    eslint: "9.6.0",
    "@typescript-eslint/eslint-plugin": "8.0.0", // split from typescript-eslint
    "@typescript-eslint/parser": "8.0.0",       // added parser
    "eslint-plugin-import": "^2.31.0",
    "eslint-config-prettier": "9.1.0",
    "eslint-plugin-prettier": "5.1.3",
    prettier: "^3.4.2",
    globals: "15.8.0",

    // Types
    "@types/express": "4.17.21",
    "@types/cors": "2.8.17",
    "@types/node": "20.14.9",
    "@types/morgan": "1.9.9",
    "@types/uuid": "9.0.8",

    // ORM & Database
    "@prisma/client": "6.0.0",
    prisma: "6.0.0",
    typeorm: "^0.3.21",
    "reflect-metadata": "0.2.2",

    // Utilities
    rxjs: "7.8.1",
    "class-validator": "^0.14.3",
    "class-transformer": "^0.5.1",
    "source-map-support": "0.5.21",

    // Logging
    pino: "^10.13.0",
    "pino-pretty": "11.2.1", // pinned working version
    "nestjs-pino": "^4.2.0",
    "pino-http": "^10.4.0",
} as const;

export type NodePackageName = keyof typeof NodePackageVersions;

export class VersionManifest {
    static getVersion(packageName: string): string {
        return (NodePackageVersions as Record<string, string>)[packageName] || "*";
    }

    static getMany(packages: string[]): Record<string, string> {
        const deps: Record<string, string> = {};
        for (const pkg of packages) {
            deps[pkg] = this.getVersion(pkg);
        }
        return deps;
    }
}
