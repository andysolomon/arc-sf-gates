---
id: soql-unfiltered
title: SOQL without WHERE or LIMIT
category: soql
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/soql-unfiltered
  - pmd:AvoidNonRestrictiveQueries
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/langCon_apex_SOQL_query_limits.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

A query with no filter and no limit can pull enough rows to blow the query-row or heap governor. Agents emit `SELECT Id FROM Account` because the object name was the whole requirement.

## Fix

Add a selective WHERE or a real LIMIT. Do not write LIMIT 50000 to silence the rule. Strict promotes this to error.

## Bad

```xml
List<Account> rows = [SELECT Id FROM Account];
```

## Good

```xml
List<Account> rows = [SELECT Id FROM Account WHERE Name = :name LIMIT 20];
```

## Not checkable when

COUNT() queries are skipped. A query that is selective only because of a sharing rule still looks unfiltered and is flagged.
