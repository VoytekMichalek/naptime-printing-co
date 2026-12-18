import { config } from "dotenv";
import { spawn } from "node:child_process";
config({ path: new URL("../.env", import.meta.url), quiet: true });
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error("Specify a command");
const child = spawn(command, args, { stdio: "inherit", env: process.env });
child.on("exit", (code) => process.exit(code ?? 1));
child.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});
