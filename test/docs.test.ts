import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import plugin from "../src/plugin.js";

const docsDir = join(new URL("..", import.meta.url).pathname, "docs/rules");

describe("rule docs", () => {
  const files = readdirSync(docsDir).filter((name) => name.endsWith(".md"));

  it("has one page for each of the 29 gates", () => {
    expect(files).toHaveLength(29);
  });

  it("keeps the catalog frontmatter", () => {
    for (const file of files) {
      const text = readFileSync(join(docsDir, file), "utf8");
      for (const field of ["id:", "title:", "category:", "kind:", "severity:", "status:", "checkable:", "docs:", "relatedSkills:"]) {
        expect(text.startsWith("---") && text.includes(field), file).toBe(true);
      }
      expect(text).toContain("## Why it bites");
      expect(text).toContain("## Fix");
      expect(text).toContain("## Not checkable when");
    }
  });

  it("points implemented pages at a rule the package exports", () => {
    const ruleIds = new Set(Object.keys(plugin.rules));
    for (const file of files) {
      const text = readFileSync(join(docsDir, file), "utf8");
      if (!text.includes("status: implemented")) continue;
      const selectors = [...text.matchAll(/eslint:arc-sf-gates\/([a-z0-9-]+)/g)].map((match) => match[1]);
      expect(selectors.length, file).toBeGreaterThan(0);
      for (const selector of selectors) expect(ruleIds.has(selector), `${file} ${selector}`).toBe(true);
    }
  });
});
