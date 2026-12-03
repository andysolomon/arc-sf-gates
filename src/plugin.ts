import { allConfig, recommendedConfig, strictConfig, type GatePlugin } from "./configs.js";
import { apexLanguage, xmlLanguage } from "./languages.js";
import { apexRules } from "./rules/apex.js";
import { javascriptRules } from "./rules/javascript.js";
import { xmlRules } from "./rules/xml.js";

const plugin = {
  meta: { name: "@andysolomon/arc-sf-gates" },
  languages: {
    apex: apexLanguage,
    xml: xmlLanguage,
  },
  rules: {
    ...javascriptRules,
    ...apexRules,
    ...xmlRules,
  },
} as GatePlugin & { meta: { name: string }; configs?: Record<string, unknown> };

plugin.configs = {
  recommended: recommendedConfig(plugin),
  strict: strictConfig(plugin),
  all: allConfig(plugin),
};

export default plugin;
