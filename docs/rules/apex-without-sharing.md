---
id: apex-without-sharing
title: Explicit without sharing
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-without-sharing
docs:
  - https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-classes-keywords-sharing.html
  - https://developer.salesforce.com/docs/platform/apex-ref/references/apex-ref/versioned-behavior-changes.html
relatedSkills:
  - platform-apex-generate
---

## Why it bites

On API 67, a class with no sharing keyword runs as with sharing. `without sharing` is an explicit bypass of the running user's record visibility. Agents add it when a query returns fewer rows than they expected.

## Fix

Leave the class `with sharing`, or omit the keyword. If one operation truly needs every row, put that operation in a small class, and gate the entry method with a Custom Permission (`FeatureManagement.checkPermission`). Do not stamp `without sharing` on the caller. PMD's ApexSharingViolations asks for some keyword; answering it with `without sharing` fails this gate.

## Bad

```xml
public without sharing class Elevated {
    public List<Account> read() {
        return [SELECT Id FROM Account LIMIT 1];
    }
}
```

## Good

```xml
public with sharing class OrderReader {
    public static List<Order> read(Id accountId) {
        return [SELECT Id FROM Order WHERE AccountId = :accountId LIMIT 200];
    }
}
```

## Not checkable when

The rule does not know whether a Custom Permission already guards the class. Declare sharing on purpose and name the permission in the review.
