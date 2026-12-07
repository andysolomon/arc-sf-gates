---
id: apex-hardcoded-ids
title: Hardcoded Salesforce ids
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/apex-hardcoded-ids
  - eslint:arc-sf-gates/no-hardcoded-id
  - oxlint:arc-sf-gates/no-hardcoded-id
  - pmd:AvoidHardcodingId
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_testing_best_practices.htm
relatedSkills:
  - platform-apex-generate
  - platform-metadata-deploy
---

## Why it bites

A 15- or 18-character id belongs to one org. Sandboxes and production do not share it. Agents paste ids from a query result because that is the value they just saw.

## Fix

Query by DeveloperName, an external id, or an id the test inserted. In LWC, take the id from the page (`@api recordId`) or from a wire. The same literal in JavaScript is `no-hardcoded-id`, which Oxlint runs. The examples use the synthetic value `001000000000001AAA`, not an id from a real org.

## Bad

```apex
return '001000000000001AAA';
```

## Good

```apex
return [SELECT Id FROM Account WHERE Name = :name LIMIT 1].Id;
```

## Not checkable when

Ids built by concatenation, or stored in a custom label, are not literals and are not flagged.
