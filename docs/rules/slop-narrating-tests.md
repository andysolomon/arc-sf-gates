---
id: slop-narrating-tests
title: Tests that assert nothing
category: slop
kind: slop
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/slop-narrating-tests
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexref.meta/apexref/apex_class_System_Assert.htm
relatedSkills:
  - platform-apex-test-generate
---

## Why it bites

Agents satisfy 'the test must assert' with `Assert.isTrue(true)`, `Assert.areEqual(1, 1)`, or an empty `Test.startTest` / `Test.stopTest` pair. The run is green. Nothing about the class was checked. Use `Assert` methods, not a comment that narrates the expected result.

## Fix

Compare a value the code produced with the value you expect: `Assert.areEqual('Sample', row.Name)`. Delete vacuous asserts. Recommended warns. Strict errors. Do not add `Assert.isTrue(true)` to quiet a coverage gap.

## Bad

```apex
Assert.isTrue(true);
Test.startTest();
Test.stopTest();
```

## Good

```apex
Account row = new Account(Name = 'Sample');
Assert.areEqual('Sample', row.Name);
```

## Not checkable when

An assert on a value that is hard-coded on both sides in two variables is not the same literal and is not flagged. `System.assertEquals(1, 1)` is flagged.
