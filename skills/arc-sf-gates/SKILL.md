---
name: arc-sf-gates
description: "Install and run arc-sf-gates, the ESLint and Oxlint merge gates for agent-written Salesforce Apex, LWC, Flow, and metadata. TRIGGER when: the user asks to lint Salesforce code, add merge gates, fail a PR on Apex or Flow violations, set up arc-sf-gates, or stop an agent from shipping SeeAllData, empty catches, without sharing, system mode, or hardcoded ids. DO NOT TRIGGER when: the user wants a new Apex feature implemented from scratch (use platform-apex-generate), a permission set authored (use platform-permission-set-generate), or an official doc lookup with no lint step (use platform-docs-get)."
metadata:
  version: "1.0"
  relatedSkills:
    - platform-docs-get
    - dx-code-analyzer-configure
    - dx-code-analyzer-run
    - dx-code-analyzer-custom-rule-create
    - platform-apex-generate
    - platform-apex-test-generate
    - experience-lwc-security-validate
    - experience-lds-best-practices-apply
    - platform-permission-set-generate
    - platform-metadata-deploy
---

# arc-sf-gates

Assume `npx skills add forcedotcom/sf-skills` is available. Use `platform-docs-get` when a rule's official URL is not enough and you need the current Salesforce page. Do not copy scripts or XPath out of sf-skills into this repo.

## Install

```bash
npm install --save-dev @andysolomon/arc-sf-gates eslint oxlint
```

Add the ESLint flat config:

```js
import gates from "@andysolomon/arc-sf-gates";

export default [...gates.configs.recommended];
```

For Oxlint, extend `configs/oxlint-recommended.json` from this package. Oxlint runs the JavaScript and LWC rules only. Apex, Flow, and metadata run under ESLint.

Wire the reusable workflow `.github/workflows/gate.yml` (`workflow_call`) or the composite action `action.yml` into the consuming repo's pull-request workflow. Recommend marking that check required in branch protection.

## Run

```bash
npx eslint .
npx oxlint --config node_modules/@andysolomon/arc-sf-gates/configs/oxlint-recommended.json .
npx arc-sf-gates --preset recommended --runner both
```

`--runner eslint` is required for Apex and XML. `--runner oxlint` is the JavaScript subset. `--runner both` is the default for the gate.

Read the diagnostic and apply the fix it names. The message is the instruction.

## Never do this to make a gate pass

- Do not set `SeeAllData=true`.
- Do not empty a catch, and do not leave only `System.debug` in it.
- Do not edit a profile. Add a permission set.
- Do not add `without sharing`. On API 67 an omitted keyword is already `with sharing`. Isolate a real elevation behind a Custom Permission.
- Do not add `WITH SYSTEM_MODE` or `AccessLevel.SYSTEM_MODE`. User mode is the default on API 67.
- Do not keep `WITH SECURITY_ENFORCED`. It does not compile at API 67.
- Do not lower a rule from error to warn, and do not disable it.
- Do not raise a baseline count. If the message says the file has fewer violations, lower the number in `.arc-sf-gates-baseline.json`.

Optional: `code-analyzer: true` on the action runs `sf code-analyzer run` with `tools/code-analyzer.yml`. That is a companion, not a replacement. Use `dx-code-analyzer-run` if the user asked for Code Analyzer specifically.
