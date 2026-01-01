/**
 * Template Generators
 * 
 * Framework-agnostic template generation for Docker, CI/CD, and other common files
 */

export { generateDockerfile, generateDockerCompose } from "./docker";
export type { DockerConfig } from "./docker";
export { generateCIWorkflow } from "./ci";
export type { CIConfig } from "./ci";
export { getPackageVersion, createDependencies, NodePackageVersions, PythonPackageVersions, GoPackageVersions } from "./package-versions";

