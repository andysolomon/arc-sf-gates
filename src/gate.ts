import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ESLint } from "eslint";

import plugin from "./plugin.js";

export interface GateOptions {
  cwd?: string;
  preset?: "recommended" | "strict" | "all";
  runner?: "eslint" | "oxlint" | "both";
  paths?: string[];
  maxWarnings?: number | null;
  baselinePath?: string;
  changedOnly?: boolean;
  baseRef?: string;
  codeAnalyzer?: boolean;
  codeAnalyzerConfig?: string;
  format?: "text" | "github";
}

export interface Violation {
  severity: "error" | "warning";
  ruleId: string;
  file: string;
  line: number;
  column: number;
  message: string;
  runner: "eslint" | "oxlint" | "code-analyzer";
}

export interface GateResult {
  status: number;
  violations: Violation[];
  warnings: number;
  errors: number;
  ratchet: string[];
  summary: string;
}

interface BaselineFile {
  files?: Record<string, Record<string, number>>;
}

const SOURCE_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".cls", ".trigger", ".xml"]);

export async function runGate(options: GateOptions = {}): Promise<GateResult> {
  const cwd = resolve(options.cwd ?? process.cwd());
  const preset = options.preset ?? "recommended";
  const runner = options.runner ?? "both";
  const paths = (options.paths?.length ? options.paths : ["."]).map((entry) => resolve(cwd, entry));
  let files = collectFiles(paths);
  if (options.changedOnly) files = filterChanged(cwd, files, options.baseRef);

  const violations: Violation[] = [];
  if (runner === "eslint" || runner === "both") violations.push(...(await lintEslint(cwd, files, preset)));
  if (runner === "oxlint" || runner === "both") violations.push(...lintOxlint(cwd, files, preset));
  if (options.codeAnalyzer) violations.push(...lintCodeAnalyzer(cwd, paths, options.codeAnalyzerConfig));
  const unique = dedupe(violations);

  const baseline = loadBaseline(options.baselinePath ? resolve(cwd, options.baselinePath) : undefined);
  const judged = applyBaseline(unique, baseline, cwd);
  const warnings = judged.kept.filter((item) => item.severity === "warning").length;
  const errors = judged.kept.filter((item) => item.severity === "error").length;
  let status = errors > 0 || judged.ratchet.length > 0 ? 1 : 0;
  if (options.maxWarnings != null && warnings > options.maxWarnings) status = 1;

  const summary = renderSummary([...judged.kept, ...judged.ratchetMessages], judged.ratchet);
  if (options.format === "github") emitGithub(judged.kept, judged.ratchet, summary);
  return { status, violations: judged.kept, warnings, errors, ratchet: judged.ratchet, summary };
}

async function lintEslint(cwd: string, files: string[], preset: string): Promise<Violation[]> {
  const configs = plugin.configs?.[preset];
  if (!Array.isArray(configs)) return [];
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: configs,
    errorOnUnmatchedPattern: false,
  });
  const targets = files.filter((file) => SOURCE_EXTENSIONS.has(extname(file)));
  if (targets.length === 0) return [];
  const results = await eslint.lintFiles(targets);
  const violations: Violation[] = [];
  for (const result of results) {
    for (const message of result.messages) {
      if (!message.ruleId && message.severity !== 2) continue;
      violations.push({
        severity: message.severity === 2 ? "error" : "warning",
        ruleId: (message.ruleId ?? "parse-error").replace(/^arc-sf-gates\//, ""),
        file: relative(cwd, result.filePath),
        line: message.line ?? 1,
        column: message.column ?? 1,
        message: message.message,
        runner: "eslint",
      });
    }
  }
  return violations;
}

function lintOxlint(cwd: string, files: string[], preset: string): Violation[] {
  const jsFiles = files.filter((file) => [".js", ".mjs", ".cjs", ".ts", ".tsx"].includes(extname(file)));
  if (jsFiles.length === 0) return [];
  const configPath = join(tmpdir(), `arc-sf-gates-oxlint-${process.pid}.json`);
  const pluginPath = oxlintPluginPath();
  const rules = preset === "recommended"
    ? { "arc-sf-gates/no-hardcoded-id": "error" }
    : {
        "arc-sf-gates/no-hardcoded-id": "error",
        "arc-sf-gates/lwc-inner-html": "error",
        "arc-sf-gates/lwc-document-query": "error",
        "arc-sf-gates/lwc-wire-stale-blank": "error",
        "arc-sf-gates/lwc-prefer-lds": "error",
        "arc-sf-gates/lwc-cacheable-apex": "error",
        "arc-sf-gates/no-hardcoded-url": "error",
      };
  writeFileSync(
    configPath,
    JSON.stringify({
      categories: {
        correctness: "off",
        suspicious: "off",
        pedantic: "off",
        perf: "off",
        style: "off",
        restriction: "off",
        nursery: "off",
      },
      jsPlugins: [{ name: "arc-sf-gates", specifier: pluginPath }],
      rules,
    }),
  );
  const binary = oxlintBinary();
  const result = spawnSync(binary, ["--config", configPath, "--format", "json", ...jsFiles], {
    cwd,
    encoding: "utf8",
  });
  if (!result.stdout.trim().startsWith("{")) {
    throw new Error(`oxlint did not return JSON (status ${result.status}):\n${result.stdout}\n${result.stderr}`);
  }
  const parsed = JSON.parse(result.stdout) as {
    diagnostics?: { message: string; severity: string; filename: string; code: string; labels?: { span?: { line?: number; column?: number } }[] }[];
  };
  return (parsed.diagnostics ?? [])
    .filter((diagnostic) => diagnostic.code?.startsWith("arc-sf-gates"))
    .map((diagnostic) => ({
      severity: diagnostic.severity === "warning" ? "warning" as const : "error" as const,
      ruleId: diagnostic.code.replace(/^arc-sf-gates\((.+)\)$/, "$1").replace(/^arc-sf-gates\//, ""),
      file: relative(cwd, diagnostic.filename.startsWith("/") ? diagnostic.filename : join(cwd, diagnostic.filename)),
      line: diagnostic.labels?.[0]?.span?.line ?? 1,
      column: diagnostic.labels?.[0]?.span?.column ?? 1,
      message: diagnostic.message,
      runner: "oxlint" as const,
    }));
}

function lintCodeAnalyzer(cwd: string, paths: string[], configPath: string | undefined): Violation[] {
  const config = configPath ?? fileURLToPath(new URL("../tools/code-analyzer.yml", import.meta.url));
  const result = spawnSync(
    "sf",
    ["code-analyzer", "run", "--config-file", config, "--target", paths.join(","), "--severity-threshold", "2", "--output-file", join(tmpdir(), "arc-sf-gates-ca.json")],
    { cwd, encoding: "utf8" },
  );
  if (result.error) {
    return [{
      severity: "error",
      ruleId: "code-analyzer",
      file: ".",
      line: 1,
      column: 1,
      message: `Salesforce Code Analyzer did not run (${result.error.message}). Install the sf CLI, the code-analyzer plugin, and Java, then rerun with code-analyzer enabled.`,
      runner: "code-analyzer",
    }];
  }
  if (result.status && result.status !== 0) {
    return [{
      severity: "error",
      ruleId: "code-analyzer",
      file: ".",
      line: 1,
      column: 1,
      message: result.stdout || result.stderr || "Code Analyzer reported severity 1 or 2 violations.",
      runner: "code-analyzer",
    }];
  }
  return [];
}

function applyBaseline(violations: Violation[], baseline: BaselineFile | null, cwd: string) {
  const groups = new Map<string, Violation[]>();
  for (const violation of violations) {
    const key = `${normalize(violation.file)}::${violation.ruleId}`;
    const list = groups.get(key) ?? [];
    list.push(violation);
    groups.set(key, list);
  }
  const allowed = new Map<string, number>();
  for (const [file, rules] of Object.entries(baseline?.files ?? {})) {
    for (const [ruleId, count] of Object.entries(rules)) allowed.set(`${normalize(file)}::${ruleId}`, count);
  }
  const kept: Violation[] = [];
  const ratchet: string[] = [];
  const ratchetMessages: Violation[] = [];
  const seen = new Set<string>();
  for (const [key, items] of groups) {
    seen.add(key);
    const cap = allowed.get(key) ?? 0;
    if (items.length > cap) kept.push(...items.slice(cap));
    if (cap > 0 && items.length < cap) {
      const [file, ruleId] = key.split("::");
      const text = `${file} now has ${items.length} ${ruleId} violation(s); lower its baseline entry from ${cap} to ${items.length}.`;
      ratchet.push(text);
      ratchetMessages.push({ severity: "error", ruleId: "baseline", file, line: 1, column: 1, message: text, runner: "eslint" });
    }
  }
  for (const [key, cap] of allowed) {
    if (seen.has(key) || cap === 0) continue;
    const [file, ruleId] = key.split("::");
    if (!existsSync(join(cwd, file))) continue;
    const text = `${file} now has 0 ${ruleId} violation(s); remove its baseline entry of ${cap}.`;
    ratchet.push(text);
    ratchetMessages.push({ severity: "error", ruleId: "baseline", file, line: 1, column: 1, message: text, runner: "eslint" });
  }
  return { kept, ratchet, ratchetMessages };
}

function loadBaseline(path: string | undefined): BaselineFile | null {
  if (!path || !existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as BaselineFile;
}

function collectFiles(paths: string[]): string[] {
  const files: string[] = [];
  for (const entry of paths) {
    if (!existsSync(entry)) continue;
    if (statSync(entry).isFile()) {
      files.push(entry);
      continue;
    }
    walk(entry, files);
  }
  return files;
}

function walk(directory: string, files: string[]): void {
  for (const name of readdirSync(directory)) {
    if (name === "node_modules" || name === "dist" || name.startsWith(".")) continue;
    const path = join(directory, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (SOURCE_EXTENSIONS.has(extname(path)) || name.endsWith(".xml")) files.push(path);
  }
}

function filterChanged(cwd: string, files: string[], baseRef: string | undefined): string[] {
  const base = baseRef || (process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : "HEAD~1");
  const diff = spawnSync("git", ["diff", "--name-only", "--diff-filter=ACMR", `${base}...HEAD`], {
    cwd,
    encoding: "utf8",
  });
  if (diff.status !== 0) return files;
  const changed = new Set(
    diff.stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((file) => resolve(cwd, file)),
  );
  return files.filter((file) => changed.has(resolve(file)));
}

function renderSummary(violations: Violation[], ratchet: string[]): string {
  const lines = ["| Severity | Rule | File | Line | Fix |", "| --- | --- | --- | --- | --- |"];
  for (const violation of violations) {
    lines.push(`| ${violation.severity} | ${violation.ruleId} | ${violation.file} | ${violation.line} | ${violation.message.replace(/\|/g, "\\|")} |`);
  }
  for (const note of ratchet) lines.push(`| error | baseline |  |  | ${note.replace(/\|/g, "\\|")} |`);
  if (violations.length === 0 && ratchet.length === 0) lines.push("|  |  |  |  | No violations. |");
  return lines.join("\n");
}

function emitGithub(violations: Violation[], ratchet: string[], summary: string): void {
  for (const violation of violations) {
    const command = violation.severity === "error" ? "error" : "warning";
    process.stdout.write(`::${command} file=${violation.file},line=${violation.line},col=${violation.column},title=arc-sf-gates/${violation.ruleId}::${violation.message}\n`);
  }
  for (const note of ratchet) process.stdout.write(`::error title=arc-sf-gates/baseline::${note}\n`);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) writeFileSync(summaryPath, `${readIfExists(summaryPath)}\n## arc-sf-gates\n\n${summary}\n`, "utf8");
}

function readIfExists(path: string): string {
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

function normalize(file: string): string {
  return file.replaceAll("\\", "/");
}

function dedupe(violations: Violation[]): Violation[] {
  const seen = new Set<string>();
  return violations.filter((violation) => {
    const key = `${violation.file}:${violation.line}:${violation.ruleId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function oxlintPluginPath(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(here, "oxlint.js"), join(here, "../dist/oxlint.js")];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error("Oxlint plugin is not built. Run npm run build before the gate.");
  }
  return found;
}

function oxlintBinary(): string {
  const local = join(dirname(fileURLToPath(import.meta.url)), "../node_modules/.bin/oxlint");
  if (existsSync(local)) return local;
  const adjacent = join(dirname(fileURLToPath(import.meta.url)), "../../node_modules/.bin/oxlint");
  if (existsSync(adjacent)) return adjacent;
  return "oxlint";
}
