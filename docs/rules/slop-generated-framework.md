---
id: slop-generated-framework
title: Empty Service, Selector, or Domain class
category: slop
kind: slop
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/slop-generated-framework
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_classes.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

Templates emit AccountService, AccountSelector, and AccountDomain with empty methods. The names are fine. The empty files are not. They give the next agent a place to hide a one-line pass-through.

## Fix

Delete the class until a method has a query, DML, or a decision. A Service that actually queries is not a violation. Recommended warns. Strict errors. Do not ban the layer. Ban the empty scaffolding.

## Bad

```xml
public class OrderService {
    public List<Order> read(Id accountId) {}
}
```

## Good

```xml
public with sharing class OrderService {
    public List<Order> read(Id accountId) {
        return [SELECT Id FROM Order WHERE AccountId = :accountId LIMIT 50];
    }
}
```

## Not checkable when

A class that does not end in Service, Selector, or Domain is not flagged, even if it is empty. A method whose body is only `return null` is not an empty body and is a review item.
