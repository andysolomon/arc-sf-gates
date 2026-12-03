#!/usr/bin/env node
import { runGate } from "./gate.js";

const args = process.argv.slice(2);

function value(name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
}

function has(name: string): boolean {
  return args.includes(name);
}

const max = value("--max-warnings");
const result = await runGate({
  preset: (value("--preset") as "recommended" | "strict" | "all" | undefined) ?? "recommended",
  runner: (value("--runner") as "eslint" | "oxlint" | "both" | undefined) ?? "both",
  paths: value("--paths")?.split(",").map((entry) => entry.trim()).filter(Boolean),
  maxWarnings: max == null || max === "" ? null : Number(max),
  baselinePath: value("--baseline"),
  changedOnly: has("--changed-only"),
  baseRef: value("--base-ref"),
  codeAnalyzer: has("--code-analyzer"),
  codeAnalyzerConfig: value("--code-analyzer-config"),
  format: (value("--format") as "text" | "github" | undefined) ?? (process.env.GITHUB_ACTIONS ? "github" : "text"),
});

for (const violation of result.violations) {
  const severity = violation.severity === "error" ? "error" : "warning";
  process.stdout.write(`${severity} ${violation.file}:${violation.line}:${violation.column} ${violation.ruleId} ${violation.message}\n`);
}
process.stdout.write(`\n${result.summary}\n`);
if (result.ratchet.length > 0) {
  process.stdout.write(`\nBaseline ratchet:\n${result.ratchet.map((line) => `- ${line}`).join("\n")}\n`);
}
process.exit(result.status);
