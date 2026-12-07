---
id: apex-cmdt-not-soql
title: SOQL against custom metadata
category: apex
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-cmdt-not-soql
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexref.meta/apexref/apex_methods_system_custom_metadata_types.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

Custom metadata is meant to be read through the generated `getInstance` and `getAll` methods, which the platform caches. A SOQL query on `__mdt` spends a SOQL count and surprises tests that expect getInstance visibility.

## Fix

Call `FeatureToggle__mdt.getInstance('Default')` or `getAll()`. Strict promotes this warn to error.

## Bad

```apex
FeatureToggle__mdt row = [SELECT DeveloperName FROM FeatureToggle__mdt LIMIT 1];
```

## Good

```apex
FeatureToggle__mdt row = FeatureToggle__mdt.getInstance('Default');
```

## Not checkable when

A query that joins metadata through a parent relationship on a normal object is not this pattern.
