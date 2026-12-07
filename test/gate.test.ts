import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { runGate } from "../src/gate.js";

const root = new URL("..", import.meta.url).pathname;

describe("pull request gate", () => {
  it("fails examples/bad and passes examples/good", async () => {
    const bad = await runGate({ cwd: root, paths: ["examples/bad"], preset: "recommended", runner: "both", format: "text" });
    expect(bad.status).toBe(1);
    expect(bad.errors).toBeGreaterThan(0);
    expect(bad.violations.some((violation) => violation.ruleId === "apex-ops-in-loop")).toBe(true);
    expect(bad.violations.some((violation) => violation.ruleId === "flow-db-in-loop")).toBe(true);
    expect(bad.violations.some((violation) => violation.ruleId === "no-hardcoded-id")).toBe(true);

    const good = await runGate({ cwd: root, paths: ["examples/good"], preset: "recommended", runner: "both", format: "text" });
    expect(good.status).toBe(0);
    expect(good.errors).toBe(0);
    expect(good.violations).toEqual([]);

    const strict = await runGate({ cwd: root, paths: ["examples/good"], preset: "strict", runner: "both", format: "text" });
    expect(strict.status).toBe(0);
    expect(strict.violations).toEqual([]);
  });

  it("lets warnings pass until max-warnings is set", async () => {
    const warned = await runGate({
      cwd: root,
      paths: ["examples/bad/Admin.profile-meta.xml"],
      preset: "recommended",
      runner: "eslint",
      format: "text",
    });
    expect(warned.warnings).toBeGreaterThan(0);
    expect(warned.status).toBe(0);

    const capped = await runGate({
      cwd: root,
      paths: ["examples/bad/Admin.profile-meta.xml"],
      preset: "recommended",
      runner: "eslint",
      maxWarnings: 0,
      format: "text",
    });
    expect(capped.status).toBe(1);
  });

  it("ratchets a per-file baseline down and ignores covered violations", async () => {
    const directory = mkdtempSync(join(tmpdir(), "arc-sf-gates-"));
    mkdirSync(join(directory, "classes"));
    writeFileSync(
      join(directory, "classes", "LoopDml.cls"),
      "public class LoopDml { public void save(List<Account> rows) { for (Account row : rows) { insert row; } } }",
    );
    const baseline = {
      files: { "classes/LoopDml.cls": { "apex-ops-in-loop": 1 } },
    };
    writeFileSync(join(directory, "baseline.json"), JSON.stringify(baseline));
    const covered = await runGate({
      cwd: directory,
      paths: ["."],
      preset: "recommended",
      runner: "eslint",
      baselinePath: "baseline.json",
      format: "text",
    });
    expect(covered.status).toBe(0);

    baseline.files["classes/LoopDml.cls"]["apex-ops-in-loop"] = 2;
    writeFileSync(join(directory, "baseline.json"), JSON.stringify(baseline));
    const stale = await runGate({
      cwd: directory,
      paths: ["."],
      preset: "recommended",
      runner: "eslint",
      baselinePath: "baseline.json",
      format: "text",
    });
    expect(stale.status).toBe(1);
    expect(stale.ratchet.length).toBeGreaterThan(0);
  });
});
