---
id: soql-injection
title: SOQL built by concatenation
category: soql
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/soql-injection
  - pmd:ApexSOQLInjection
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_dynamic_soql.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

Database.query of a string joined with `+` treats user input as SOQL. A quote in the value changes the query. Bind variables in a static query do not.

## Fix

Use `[SELECT ... WHERE Name = :name]` or `Database.queryWithBinds`. Allow-list dynamic field names before you interpolate them. Do not hide the `+` in a helper that still returns the joined string to `Database.query` in the same method if you can pass the bind instead.

## Bad

```apex
Database.query('SELECT Id FROM Account' + name);
```

## Good

```xml
List<Account> rows = [SELECT Id FROM Account WHERE Name = :name LIMIT 5];
```

## Not checkable when

Concatenation in a previous statement (`String q = ... + name; Database.query(q);`) is not flagged in v1.
