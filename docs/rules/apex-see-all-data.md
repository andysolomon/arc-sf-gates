---
id: apex-see-all-data
title: SeeAllData on tests
category: apex
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-see-all-data
  - pmd:ApexUnitTestShouldNotUseSeeAllData
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_testing_seealldata_using.htm
relatedSkills:
  - platform-apex-test-generate
---

## Why it bites

SeeAllData=true binds the test to whatever rows happen to exist in the org. The test passes in the org the agent queried and fails in a scratch org. It is the usual way an agent 'fixes' a query that returned nothing.

## Fix

Insert the rows inside the test, or build them with a factory. Query those rows. Do not set SeeAllData.

## Bad

```apex
@IsTest(SeeAllData=true)
public class SeeAllData {
    @IsTest static void readsOrg() {
        Account row = [SELECT Id FROM Account LIMIT 1];
    }
}
```

## Good

```apex
@IsTest
public class Isolated {
    @IsTest static void buildsRows() {
        insert new Account(Name = 'Sample');
    }
}
```

## Not checkable when

A test that reaches org data through a custom setting already present in the org is a review item. The annotation itself is what this rule sees.
