---
id: apex-logic-in-trigger
title: Logic left in the trigger
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-logic-in-trigger
  - pmd:AvoidLogicInTrigger
docs:
  - https://developer.salesforce.com/docs/platform/apex-dev/references/apex-dev/apex-classes-keywords-sharing.html
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_triggers.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

Triggers cannot declare sharing. On current APIs the trigger context itself is without sharing, while database statements inside it default to user mode. Branching, queries, and DML in the trigger body are hard to test and easy to duplicate when a second trigger appears.

## Fix

One trigger per object. The body calls a handler: `OrderTriggerHandler.run(Trigger.new);`. Put the branch and the DML in a with sharing class.

## Bad

```apex
trigger OrderTrigger on Order (before insert) {
    if (Trigger.isInsert) {
        insert Trigger.new;
    }
}
```

## Good

```apex
trigger OrderTrigger on Order (before insert) {
    OrderTriggerHandler.run(Trigger.new);
}
```

## Not checkable when

A handler call that itself ignores bulk Trigger.new is a review item. This rule only checks the trigger file.
