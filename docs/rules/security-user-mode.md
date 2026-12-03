---
id: security-user-mode
title: Opting out of user mode
category: security
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/security-user-mode
docs:
  - https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html
  - https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-classes-enforce-usermode.html
relatedSkills:
  - platform-apex-generate
  - platform-docs-get
---

## Why it bites

API 66 and earlier run database operations in system mode unless the code opts into user mode. API 67 runs them in user mode unless the code opts out. Agents that learned the old rule add `WITH SYSTEM_MODE` or `AccessLevel.SYSTEM_MODE` so a query returns fields the user cannot read.

## Fix

Delete the opt-out. User mode is the default. `WITH USER_MODE` is allowed when you want the mode written down. Do not add `without sharing` or `SeeAllData=true` to see the same rows.

## Bad

```xml
List<Account> rows = [SELECT Id FROM Account WITH SYSTEM_MODE];
Database.insert(rows, AccessLevel.SYSTEM_MODE);
```

## Good

```xml
List<Account> rows = [SELECT Id FROM Account WITH USER_MODE LIMIT 1];
```

## Not checkable when

A system-mode opt-out built by dynamic SOQL text is not a SOQL node. `AccessLevel.SYSTEM_MODE` stored in a variable and passed later is not flagged.
