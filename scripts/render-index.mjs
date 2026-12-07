import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const docsDir = join(root, "docs/rules");
const readmePath = join(root, "README.md");
const check = process.argv.includes("--check");

const rows = readdirSync(docsDir)
  .filter((name) => name.endsWith(".md"))
  .map((name) => parse(readFileSync(join(docsDir, name), "utf8")))
  .sort((left, right) => left.category.localeCompare(right.category) || left.id.localeCompare(right.id));

const table = [
  "| Id | Category | Kind | Severity | Status | Runners |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((row) => `| \`${row.id}\` | ${row.category} | ${row.kind} | ${row.severity} | ${row.status} | ${row.runners || "review"} |`),
].join("\n");

const start = "<!-- rules:start -->";
const end = "<!-- rules:end -->";
const readme = readFileSync(readmePath, "utf8");
if (!readme.includes(start) || !readme.includes(end)) {
  console.error("README.md is missing rules markers");
  process.exit(1);
}
const next = readme.replace(new RegExp(`${start}[\\s\\S]*?${end}`), `${start}\n${table}\n${end}`);
if (check && next !== readme) {
  console.error("README rule index is stale. Run node scripts/render-index.mjs");
  process.exit(1);
}
if (!check) writeFileSync(readmePath, next);
console.log(`${rows.length} rules indexed`);

function parse(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const field = (name) => block.match(new RegExp(`^${name}:\\s*(.*)$`, "m"))?.[1]?.trim() ?? "";
  const runners = field("runners").replace("[", "").replace("]", "");
  return {
    id: field("id"),
    category: field("category"),
    kind: field("kind"),
    severity: field("severity"),
    status: field("status"),
    runners,
  };
}
