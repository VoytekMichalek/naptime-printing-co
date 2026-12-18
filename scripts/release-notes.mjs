import { readFileSync } from "node:fs";
const tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? "")) throw new Error("Expected vX.Y.Z");
const changelog = readFileSync("CHANGELOG.md", "utf8");
const version = tag.slice(1);
const section = changelog
  .split(
    new RegExp("^## " + version.replaceAll(".", "\\.") + "[^\\n]*\\n", "m"),
  )[1]
  ?.split(/^## /m)[0]
  ?.trim();
if (!section) throw new Error("Add a changelog section for " + tag);
console.log("Naptime Printing Co " + tag + "\n\n" + section);
