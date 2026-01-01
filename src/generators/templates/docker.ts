/**
 * Docker Template Generator
 * 
 * Generates Docker and docker-compose configurations
 * Framework-agnostic template generation
 */

import { GeneratorOptions } from "../base";

export interface DockerConfig {
    database?: "postgresql" | "mysql" | "mongodb" | "sqlite";
    orm?: string;
    port?: number;
    language: string;
    framework?: string;
}

/**
 * Generate Dockerfile based on language and framework
 */
export function generateDockerfile(config: DockerConfig): string {
    const { language, framework, orm, port = 3000 } = config;

    if (language === "ts" || language === "js") {
        return generateNodeDockerfile(framework, orm, port);
    } else if (language === "py") {
        return generatePythonDockerfile(framework, port);
    } else if (language === "go") {
        return generateGoDockerfile(port);
    }

    throw new Error(`Unsupported language for Docker: ${language}`);
}

/**
 * Generate docker-compose.yml
 */
export function generateDockerCompose(config: DockerConfig): string {
    const { database, language, framework, port = 3000 } = config;

    const dbService = generateDatabaseService(database);
    const dbUrl = generateDatabaseUrl(database, language);

    const appService = generateAppService(language, framework, port, dbUrl, database);

    return `version: '3.8'
services:
${appService}${dbService ? `\n${dbService}` : ""}
${database !== "sqlite" && database !== undefined ? generateCacheService() : ""}`;
}

function generateNodeDockerfile(framework?: string, orm?: string, port: number = 3000): string {
    const isNextJS = framework === "nextjs";
    
    if (isNextJS) {
        return `FROM node:18-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE ${port}
ENV PORT ${port}
CMD ["node", "server.js"]`;
    }

    return `FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
${orm === 'prisma' ? 'RUN npx prisma generate' : ''}
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
${orm === 'prisma' ? 'COPY --from=builder /app/prisma ./prisma' : ''}
RUN npm ci --production
${orm === 'prisma' ? 'RUN npx prisma generate' : ''}
EXPOSE ${port}
CMD ["npm", "start"]`;
}

function generatePythonDockerfile(framework?: string, port: number = 8000): string {
    const isDjango = framework === "django";
    const cmd = isDjango 
        ? 'CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]'
        : 'CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]';

    return `FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE ${port}
${cmd}`;
}

function generateGoDockerfile(port: number = 8080): string {
    return `FROM golang:1.21-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o main cmd/server/main.go

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/main .
COPY --from=builder /app/.env .
EXPOSE ${port}
CMD ["./main"]`;
}

function generateDatabaseService(database?: string): string {
    if (database === "postgresql") {
        return `  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=appdb
    ports:
      - "5432:5432"`;
    } else if (database === "mysql") {
        return `  db:
    image: mysql:8
    environment:
      - MYSQL_ROOT_PASSWORD=password
      - MYSQL_DATABASE=appdb
    ports:
      - "3306:3306"`;
    }
    return "";
}

function generateDatabaseUrl(database: string | undefined, language: string): string {
    if (database === "postgresql") {
        return language === "go" 
            ? "host=db user=user password=password dbname=appdb port=5432 sslmode=disable"
            : "postgresql://user:password@db:5432/appdb?schema=public";
    } else if (database === "mysql") {
        return language === "go"
            ? "root:password@tcp(db:3306)/appdb?charset=utf8mb4&parseTime=True&loc=Local"
            : "mysql://root:password@db:3306/appdb";
    }
    return "";
}

function generateAppService(
    language: string,
    framework: string | undefined,
    port: number,
    dbUrl: string,
    database: string | undefined
): string {
    const envVars: string[] = [
        `      - PORT=${port}`,
        `      - NODE_ENV=production`,
    ];

    if (dbUrl) {
        envVars.push(`      - DATABASE_URL=\${DATABASE_URL:-${dbUrl}}`);
    }

    if (language === "ts" || language === "js") {
        envVars.push(`      - REDIS_URL=redis://cache:6379`);
    }

    const dependsOn: string[] = [];
    if (database && database !== "sqlite") {
        dependsOn.push("      - db");
    }
    if (language === "ts" || language === "js") {
        dependsOn.push("      - cache");
    }

    const dependsOnStr = dependsOn.length > 0 ? `\n    depends_on:\n${dependsOn.join("\n")}` : "";

    return `  app:
    build: .
    ports:
      - "${port}:${port}"
    environment:
${envVars.join("\n")}${dependsOnStr}
    restart: always`;
}

function generateCacheService(): string {
    return `  cache:
    image: redis:7-alpine
    ports:
      - "6379:6379"`;
}

