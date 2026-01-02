import { ArchitectureValidator } from "../../core/architecture/validator";
import chalk from "chalk";
import path from "path";

export async function syncCommand() {
    const projectRoot = process.cwd();
    const validator = new ArchitectureValidator();

    console.log(chalk.blue("🔄 Syncing architecture with architecture-rules.json..."));

    const result = await validator.validate(projectRoot);

    if (result.warnings.length > 0) {
        console.log(chalk.yellow("\n⚠️  Warnings:"));
        result.warnings.forEach(warn => console.log(chalk.yellow(`   - ${warn}`)));
    }

    if (result.success) {
        console.log(chalk.green.bold("\n✅ Architecture is valid and in sync!"));
        if (result.warnings.length > 0) {
            console.log(chalk.gray("   (Some warnings were found but do not block sync)"));
        }
    } else {
        console.log(chalk.red.bold("\n❌ Architecture violations found:"));
        result.errors.forEach(err => console.log(chalk.red(`   - ${err}`)));
        console.log(chalk.yellow("\n💡 Tip: Fix these violations to ensure architectural compliance."));
        process.exit(1);
    }
}
