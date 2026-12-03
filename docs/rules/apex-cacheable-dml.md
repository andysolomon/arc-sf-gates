---
id: apex-cacheable-dml
title: DML in a cacheable Apex method
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/apex-cacheable-dml
  - oxlint:arc-sf-gates/lwc-cacheable-apex
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_classes_annotation_AuraEnabled.htm
relatedSkills:
  - platform-apex-generate
  - experience-lwc-security-validate
---

## Why it bites

`@AuraEnabled(cacheable=true)` methods are not allowed to perform DML. The platform throws when the component calls them. Agents mark a method cacheable because the LWC wire slot wanted it, then leave the insert in place.

## Fix

Split the read from the write. Only the read stays cacheable. On the client, `lwc-cacheable-apex` (Oxlint and ESLint) flags an imported Apex method called inside a loop: pass the ids in one call.

## Bad

```apex
@AuraEnabled(cacheable=true)
public static void save() {
    insert new Account(Name = 'Sample');
}
```

## Good

```xml
@AuraEnabled(cacheable=true)
public static List<Account> read() {
    return [SELECT Id FROM Account LIMIT 1];
}
```

## Not checkable when

DML inside a method this method calls in another class is not seen. The client rule does not know whether the Apex method is cacheable; it flags the loop either way.
