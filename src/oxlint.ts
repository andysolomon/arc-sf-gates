import { definePlugin } from "@oxlint/plugins";

import { javascriptRules } from "./rules/javascript.js";

const plugin = definePlugin({
  meta: { name: "arc-sf-gates" },
  rules: javascriptRules,
});

export default plugin;
