---
id: meta-destructive-changes
title: Destructive changes manifest
category: metadata
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/meta-destructive-changes
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/meta_deploy_deleting_files.htm
relatedSkills:
  - platform-metadata-deploy
---

## Why it bites

A destructive manifest deletes metadata on deploy. Agents generate one to 'clean up' a component they replaced, including objects a human still needs.

## Fix

Do not add `destructiveChanges.xml` in an agent commit. If a deletion is intended, a human reviews the manifest on its own. Strict flags a file whose path contains `destructiveChanges`.

## Bad

```xml
destructiveChanges.xml listing ApexClass members
```

## Good

```xml
A package.xml that deploys the replacement, with no destructive manifest.
```

## Not checkable when

The rule matches the file path. A destructive manifest renamed to something else is not flagged.
