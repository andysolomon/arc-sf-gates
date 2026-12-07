---
id: apex-debug-spam
title: System.debug left on the path
category: apex
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-debug-spam
  - pmd:AvoidDebugStatements
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexref.meta/apexref/apex_methods_system_system.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

System.debug runs even when nobody is watching a log, and it is how generated code dumps entire records into a log a later reader can open.

## Fix

Delete the call. If a failure must be recorded, log a short message at a level your logger drops in production. This rule is warn in recommended and error in strict.

## Bad

```apex
System.debug(row);
```

## Good

```apex
insert rows;
```

## Not checkable when

A wrapper named `log` that calls System.debug is not flagged.
