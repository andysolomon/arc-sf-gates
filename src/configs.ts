import type { Linter } from "eslint";

import babelParser from "@babel/eslint-parser";

export interface GatePlugin {
  rules: Record<string, unknown>;
  languages?: Record<string, unknown>;
}

const babelLanguage = {
  parser: babelParser,
  parserOptions: {
    requireConfigFile: false,
    babelOptions: {
      babelrc: false,
      configFile: false,
      parserOpts: {
        plugins: [["decorators", { decoratorsBeforeExport: true }]],
      },
    },
  },
  sourceType: "module" as const,
  ecmaVersion: "latest" as const,
};

type Severity = "error" | "warn" | "off";

const recommendedJs: Record<string, Severity> = {
  "arc-sf-gates/no-hardcoded-id": "error",
};

const strictJs: Record<string, Severity> = {
  ...recommendedJs,
  "arc-sf-gates/lwc-inner-html": "error",
  "arc-sf-gates/lwc-document-query": "error",
  "arc-sf-gates/lwc-wire-stale-blank": "error",
  "arc-sf-gates/lwc-prefer-lds": "error",
  "arc-sf-gates/lwc-cacheable-apex": "error",
  "arc-sf-gates/no-hardcoded-url": "error",
};

const recommendedApex: Record<string, Severity> = {
  "arc-sf-gates/apex-ops-in-loop": "error",
  "arc-sf-gates/apex-without-sharing": "error",
  "arc-sf-gates/security-user-mode": "error",
  "arc-sf-gates/soql-injection": "error",
  "arc-sf-gates/apex-see-all-data": "error",
  "arc-sf-gates/apex-hardcoded-ids": "error",
  "arc-sf-gates/apex-security-enforced": "error",
  "arc-sf-gates/slop-narrating-tests": "warn",
  "arc-sf-gates/slop-generated-framework": "warn",
};

const strictApex: Record<string, Severity> = {
  ...recommendedApex,
  "arc-sf-gates/slop-narrating-tests": "error",
  "arc-sf-gates/slop-generated-framework": "error",
  "arc-sf-gates/apex-empty-catch": "error",
  "arc-sf-gates/apex-cacheable-dml": "error",
  "arc-sf-gates/apex-logic-in-trigger": "error",
  "arc-sf-gates/integ-named-credentials": "error",
  "arc-sf-gates/apex-no-future": "error",
  "arc-sf-gates/apex-debug-spam": "error",
  "arc-sf-gates/soql-unfiltered": "error",
  "arc-sf-gates/apex-cmdt-not-soql": "error",
};

const recommendedXml: Record<string, Severity> = {
  "arc-sf-gates/flow-db-in-loop": "error",
  "arc-sf-gates/meta-profiles-not-permsets": "warn",
};

const strictXml: Record<string, Severity> = {
  ...recommendedXml,
  "arc-sf-gates/meta-profiles-not-permsets": "error",
  "arc-sf-gates/flow-system-context": "error",
  "arc-sf-gates/flow-missing-fault": "error",
  "arc-sf-gates/security-modify-all-data": "error",
  "arc-sf-gates/meta-api-version-drift": "error",
  "arc-sf-gates/meta-destructive-changes": "error",
};

function blocks(plugin: GatePlugin, js: Record<string, Severity>, apex: Record<string, Severity>, xml: Record<string, Severity>): Linter.Config[] {
  return [
    {
      files: ["**/*.{js,mjs,cjs}"],
      plugins: { "arc-sf-gates": plugin as never },
      languageOptions: babelLanguage,
      rules: js,
    },
    {
      files: ["**/*.{cls,trigger}"],
      plugins: { "arc-sf-gates": plugin as never },
      language: "arc-sf-gates/apex",
      rules: apex,
    },
    {
      files: ["**/*.xml"],
      plugins: { "arc-sf-gates": plugin as never },
      language: "arc-sf-gates/xml",
      rules: xml,
    },
  ];
}

export function recommendedConfig(plugin: GatePlugin): Linter.Config[] {
  return blocks(plugin, recommendedJs, recommendedApex, recommendedXml);
}

export function strictConfig(plugin: GatePlugin): Linter.Config[] {
  return blocks(plugin, strictJs, strictApex, strictXml);
}

export function allConfig(plugin: GatePlugin): Linter.Config[] {
  return strictConfig(plugin);
}

export const oxlintRecommendedRules = recommendedJs;
export const oxlintStrictRules = strictJs;
