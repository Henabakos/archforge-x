import chalk from "chalk";

/**
 * Replaces ${VAR_NAME} with environment variable values.
 */
export function substituteEnvVars(content: string): string {
    return content.replace(/\$\{([^}]+)\}/g, (_, key) => {
        const val = process.env[key];
        if (!val) {
            console.warn(chalk.yellow(`⚠️  Warning: Environment variable \${${key}} is not defined.`));
            return "";
        }
        return val;
    });
}

/**
 * Replaces {{placeholder}} with provided values.
 */
export function replacePlaceholders(
    content: string,
    placeholders: Record<string, string>
): string {
    let result = content;
    for (const [key, value] of Object.entries(placeholders)) {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, "g");
        result = result.replace(regex, value);
    }
    return result;
}
