---
id: apex-empty-catch
title: Empty catch
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-empty-catch
  - pmd:EmptyCatchBlock
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_exception_definition.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

An empty catch turns a failed DML into a successful method. Agents add it when a test throws and they want the run to go green.

## Fix

Rethrow, return a result the caller checks, or record the message where an operator will see it. A comment or a System.debug as the only statement is not a fix. Strict treats a debug-only catch as still empty of handling because the debug rule is separate; do not use debug as the body.

## Bad

```apex
try {
    insert row;
} catch (Exception error) {
}
```

## Good

```apex
try {
    insert row;
} catch (DmlException error) {
    throw error;
}
```

## Not checkable when

A catch whose only statement is System.debug is not empty, so strict should still fail it via apex-debug-spam. A catch that logs and swallows a real failure needs a reviewer.
