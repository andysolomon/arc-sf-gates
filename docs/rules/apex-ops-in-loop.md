---
id: apex-ops-in-loop
title: DML, SOQL, and enqueue inside loops
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-ops-in-loop
  - pmd:OperationWithLimitsInLoop
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_gov_limits.htm
relatedSkills:
  - platform-apex-generate
  - dx-code-analyzer-run
---

## Why it bites

Apex counts each SOQL, DML, and Queueable enqueue against the transaction. An agent that writes `insert row` inside `for (Account row : rows)` spends one DML per row and dies at 150. The compiler accepts it. The transaction does not.

## Fix

Gather the records in a list inside the loop, then call `insert`, `update`, `delete`, or `Database` once after the loop. A query that is the for-each iterator (`for (Account row : [SELECT ...])`) is not this bug. Do not catch `LimitException`.

## Bad

```apex
for (Account row : rows) {
    insert row;
}
```

## Good

```apex
insert rows;
```

## Not checkable when

A limit call hidden in a method in another class is not followed. The rule sees the loop body in this file only.
