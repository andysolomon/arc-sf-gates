# arc-sf-gates

Merge gates for agent-written Salesforce Apex, LWC, Flow, and metadata.

The product is a linter. Each rule's message tells the agent how to fix the violation, in the same spirit as [anti-slop](https://github.com/dmmulroy/anti-slop) (low-signal generated code) and [landmines](https://github.com/interfere-inc/landmines) (checks that pass CI while the code stays dishonest). Salesforce source is not JavaScript, so the Apex, Flow, and metadata rules are an ESLint language plugin. The LWC rules are written once against the ESLint rule API and load in both ESLint and Oxlint.

API 67, checked against the [versioned behavior changes](https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html) and the [sharing keywords](https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-classes-keywords-sharing.html) page:

- Database operations run in user mode unless the code opts out.
- A class with no sharing keyword runs `with sharing`.
- `WITH SECURITY_ENFORCED` does not compile. Use user mode, or write `WITH USER_MODE` when you want the mode visible.

Apache-2.0. The rule text and the parsers' glue are original. Nothing here copies forcedotcom/sf-skills. That project is a dependency for the agent skill (`npx skills add forcedotcom/sf-skills`), not a source tree to vendor.

## Install

Node 22 or newer.

```bash
npm install --save-dev @andysolomon/arc-sf-gates
```

Until the package is published, install from a checkout of this repo, or call the composite action below, which builds the checkout it ships with.

ESLint flat config:

```js
import gates from "@andysolomon/arc-sf-gates";

export default [
  ...gates.configs.recommended,
];
```

`recommended` errors on governor-limit work in loops, explicit `without sharing`, user-mode opt-out, SOQL concatenation, `SeeAllData=true`, hardcoded ids, Flow data elements inside loops, and `WITH SECURITY_ENFORCED`. It warns on vacuous tests, empty Service/Selector/Domain classes, and field permissions edited on profiles.

`strict` turns those warns into errors and adds the LWC, callout, fault-path, ModifyAllData, apiVersion, and destructive-manifest rules. `all` is `strict` in v1: every implemented rule is in `strict`. Documented rules that are not implemented yet are absent from both.

Oxlint only runs the JavaScript subset. Apex and XML need ESLint.

```json
{
  "extends": ["./node_modules/@andysolomon/arc-sf-gates/configs/oxlint-recommended.json"]
}
```

The shipped Oxlint files live in `configs/`. They turn Oxlint's own categories off so this package does not inherit a second style guide, and they enable `arc-sf-gates` rules.

## Which runner runs which rules

| Runner | What it lints |
| --- | --- |
| Oxlint | `lwc-inner-html`, `lwc-document-query`, `lwc-wire-stale-blank`, `lwc-prefer-lds`, `lwc-cacheable-apex`, `no-hardcoded-id`, `no-hardcoded-url` |
| ESLint | Those JavaScript rules, plus Apex (`.cls`, `.trigger`) and metadata XML (profiles, permission sets, flows, destructive manifests) |

Apex is parsed with [`@apexdevtools/apex-parser`](https://www.npmjs.com/package/@apexdevtools/apex-parser) (ANTLR, pure JavaScript). `tree-sitter-sfapex` was the alternative. It needs a native build, which is a poor dependency for a lint package that has to install in CI. The ANTLR tree is converted into a small AST with locations so rules use ordinary visitors (`ForStatement`, `SoqlExpression`, `MethodCall`). Triggers parse through `triggerUnit`; classes through `compilationUnit`. XML is a small element parser with line and column, enough for Flow connectors and permission XML. Oxlint cannot host either language.

## Use as a PR gate

The gate fails the job when an error-severity rule finds a violation that the baseline does not already allow. Warnings print and do not fail the job unless you set `max-warnings`. A baseline file records, per file and rule, how many existing violations are allowed. New violations fail. If a file now has fewer violations than the baseline, the job fails too, and the message tells you to lower that count. That is the same ratchet as landmines' allowlists.

```json
{
  "files": {
    "force-app/main/default/classes/Legacy.cls": {
      "apex-ops-in-loop": 2
    }
  }
}
```

Copy this into the consuming repo's `.github/workflows/apex-gates.yml`:

```yaml
name: arc-sf-gates
on:
  pull_request:
jobs:
  gate:
    uses: andysolomon/arc-sf-gates/.github/workflows/gate.yml@main
    with:
      preset: recommended
      runner: both
      paths: .
      changed-only: true
      code-analyzer: false
```

Or call the composite action after checkout:

```yaml
jobs:
  gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: andysolomon/arc-sf-gates@main
        with:
          preset: recommended
          runner: both
          changed-only: true
```

Mark the job as a required status check in branch protection so a red gate blocks merge. `changed-only` reports files in `git diff base...HEAD`. `code-analyzer: true` installs the Salesforce CLI and the Code Analyzer plugin and runs `sf code-analyzer run` with `tools/code-analyzer.yml`, failing on severity 1 and 2. That path needs network and Java. It is optional. The ESLint and Oxlint runs are the gate.

Locally, after `npm run build`:

```bash
node dist/cli.js --preset recommended --runner both --paths .
node dist/cli.js --preset recommended --runner eslint --baseline .arc-sf-gates-baseline.json --max-warnings 0
```

On GitHub, the command emits `::error` and `::warning` annotations on the changed lines and appends a markdown table to the job summary. `.github/arc-sf-gates-matcher.json` is a problem matcher for the text lines (`error file:line:col rule message`) if you add it with `::add-matcher::`.

Do not make the gate green by setting `SeeAllData=true`, inserting an empty catch, editing a profile, adding `without sharing`, opting into system mode, or lowering a rule from error to warn. Lower a baseline number only when the violation count actually dropped.

## Philosophy

Landmines are checks the compiler and the test run will not catch: a loop that dies at 150 DML, a sharing bypass, a test that sees the org, a flow that writes one row at a time. Slop is generated code that compiles and says nothing: `Assert.isTrue(true)`, an empty `OrderService`. The message is the fix. An agent that only reads the diagnostic should be able to change the code without a second document.

## Rule index

<!-- rules:start -->
| Id | Category | Kind | Severity | Status | Runners |
| --- | --- | --- | --- | --- | --- |
| `apex-cacheable-dml` | apex | landmine | error | implemented | eslint, oxlint |
| `apex-callout-uncommitted-work` | apex | landmine | error | review-only | review |
| `apex-cmdt-not-soql` | apex | landmine | warn | implemented | eslint |
| `apex-debug-spam` | apex | landmine | warn | implemented | eslint |
| `apex-empty-catch` | apex | landmine | error | implemented | eslint |
| `apex-hardcoded-ids` | apex | landmine | error | implemented | eslint, oxlint |
| `apex-logic-in-trigger` | apex | landmine | error | implemented | eslint |
| `apex-no-future` | apex | landmine | warn | implemented | eslint |
| `apex-ops-in-loop` | apex | landmine | error | implemented | eslint |
| `apex-security-enforced-removed` | apex | landmine | error | implemented | eslint |
| `apex-see-all-data` | apex | landmine | error | implemented | eslint |
| `apex-without-sharing` | apex | landmine | error | implemented | eslint |
| `flow-db-in-loop` | flow | landmine | error | implemented | eslint |
| `flow-missing-fault` | flow | landmine | warn | implemented | eslint |
| `flow-system-context` | flow | landmine | error | implemented | eslint |
| `integ-named-credentials` | integration | landmine | error | implemented | eslint, oxlint |
| `lwc-document-query` | lwc | landmine | error | implemented | eslint, oxlint |
| `lwc-inner-html` | lwc | landmine | error | implemented | eslint, oxlint |
| `lwc-prefer-lds` | lwc | landmine | warn | implemented | eslint, oxlint |
| `lwc-wire-stale-blank` | lwc | landmine | warn | implemented | eslint, oxlint |
| `meta-api-version-drift` | metadata | landmine | warn | implemented | eslint |
| `meta-destructive-changes` | metadata | landmine | error | implemented | eslint |
| `meta-profiles-not-permsets` | metadata | landmine | warn | implemented | eslint |
| `security-modify-all-data` | security | landmine | error | implemented | eslint |
| `security-user-mode` | security | landmine | error | implemented | eslint |
| `slop-generated-framework` | slop | slop | warn | implemented | eslint |
| `slop-narrating-tests` | slop | slop | warn | implemented | eslint |
| `soql-injection` | soql | landmine | error | implemented | eslint |
| `soql-unfiltered` | soql | landmine | warn | implemented | eslint |
<!-- rules:end -->

## Code Analyzer

`tools/code-analyzer.yml` is an optional companion for `sf code-analyzer run`. It is not the primary runner. The `checkable` field on each rule page lists the Code Analyzer selector when one exists (`pmd:OperationWithLimitsInLoop`, `flow:DbInLoop`) and the ESLint or Oxlint rule that actually ships here. The regex rules in that file are original.

## Development

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
node dist/cli.js --preset recommended --runner both --paths examples/bad   # must exit non-zero
node dist/cli.js --preset recommended --runner both --paths examples/good  # must exit 0
```

`npm test` runs RuleTester for every implemented rule under ESLint, and under Oxlint for the JavaScript rules, plus the gate against `examples/bad` and `examples/good`.

## License

Apache-2.0. See `LICENSE`.
