/**
 * Template Generators
 * 
 * Framework-agnostic template generation for Docker, CI/CD, and other common files
 */

export { generateDockerfile, generateDockerCompose } from "./docker";
export type { DockerConfig } from "./docker";
export { generateCIWorkflow } from "./ci";
export type { CIConfig } from "./ci";

// TypeORM Templates
export {
    generateBaseEntity,
    generateUserEntity,
    generateEntityIndex,
    generateExpressRepository,
    generateExpressDataSource,
    generateNestJSTypeORMModule,
    generateNestJSUserRepository,
    generateUserMapper,
    generateRepositoryInterface,
    generateNestJSRepositoryModule,
    generateExpressDatabaseInit,
} from "./typeorm";
export type { TypeORMConfig } from "./typeorm";

// Auth Templates
export {
    generateExpressJwtMiddleware,
    generateExpressAuthService,
    generateExpressAuthRoutes,
    generateExpressAuthConfig,
    generateNestJSAuthModule,
    generateNestJSAuthService,
    generateNestJSJwtStrategy,
    generateNestJSJwtAuthGuard,
    generateNestJSAuthDecorators,
    generateNestJSAuthController,
    generateNestJSPublicDecorator,
} from "./auth";
