---
id: apex-security-enforced-removed
title: WITH SECURITY_ENFORCED
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-security-enforced
docs:
  - https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html
relatedSkills:
  - platform-apex-generate
  - platform-docs-get
---

## Why it bites

API 67 rejects `WITH SECURITY_ENFORCED` in Apex SOQL. The class does not compile. Agents still emit the clause because older security write-ups taught it as the way to turn on field security.

## Fix

Delete the clause. User mode is already the default. Spell `WITH USER_MODE` only when you want the mode visible in the query. Do not drop the class apiVersion to 66 to keep the clause.

## Bad

```xml
List<Account> rows = [SELECT Id FROM Account WITH SECURITY_ENFORCED];
```

## Good

```xml
List<Account> rows = [SELECT Id FROM Account WITH USER_MODE LIMIT 1];
```

## Not checkable when

The clause inside a string passed to `Database.query` is not a SOQL node and is not flagged. Prefer a bind.
