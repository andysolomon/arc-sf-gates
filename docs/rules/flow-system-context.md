---
id: flow-system-context
title: Flow running in system context
category: flow
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/flow-system-context
  - flow:PreventPassingUserDataIntoElementWithoutSharing
docs:
  - https://developer.salesforce.com/docs/platform/salesforce-code-analyzer/guide/rules-flow.html
relatedSkills:
  - automation-flow-generate
---

## Why it bites

SystemModeWithoutSharing and SystemModeWithSharing let the flow read and write records the running user cannot. Agents pick system context when a Get Records element returns nothing in a user test.

## Fix

Run the flow in user context. If one step must elevate, split that step and name the permission it needs. Strict flags `runInMode` values that contain `SystemMode`. Code Analyzer's user-data rules cover the security reading of the same choice.

## Bad

```xml
<runInMode>SystemModeWithoutSharing</runInMode>
```

## Good

```apex
Omit runInMode, or set the flow to user context in Flow Builder.
```

## Not checkable when

A flow with no `runInMode` element is not flagged. Default context still depends on how the flow is launched; confirm that in review for screen flows launched from a system path.
