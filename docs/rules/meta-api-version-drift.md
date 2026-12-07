---
id: meta-api-version-drift
title: apiVersion other than 67.0
category: metadata
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/meta-api-version-drift
docs:
  - https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html
  - https://developer.salesforce.com/docs/atlas.en-us.sfdx_dev.meta/sfdx_dev/sfdx_dev_ws_config.htm
relatedSkills:
  - platform-metadata-deploy
---

## Why it bites

These gates assume API 67: user mode by default, omitted sharing means with sharing, and `WITH SECURITY_ENFORCED` does not compile. A file left on 66 keeps the old system-mode default.

## Fix

Set `apiVersion` to the `sourceApiVersion` in `sfdx-project.json`. This rule compares to 67.0. Strict errors when the text is anything else. Do not lower the version to make an old clause compile.

## Bad

```xml
<apiVersion>66.0</apiVersion>
```

## Good

```xml
<apiVersion>67.0</apiVersion>
```

## Not checkable when

The rule does not open `sfdx-project.json`. If your project standard is newer than 67.0, treat a mismatch as a review and update the rule's expected version in a later release.
