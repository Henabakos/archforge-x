import { ArchitectureValidator } from "../../core/architecture/validator";
import chalk from "chalk";
import path from "path";

export async function syncCommand() {
    const projectRoot = process.cwd();
    const validator = new ArchitectureValidator();

    console.log(chalk.blue("🔄 Syncing architecture with archforge.yaml..."));

    const result = await validator.validate(projectRoot);

    if (result.success) {
        console.log(chalk.green.bold("✅ Architecture is valid and in sync!"));
    } else {
        console.log(chalk.red.bold("❌ Architecture violations found:"));
        result.errors.forEach(err => console.log(chalk.red(`   - ${err}`)));
        process.exit(1);
    }
}
