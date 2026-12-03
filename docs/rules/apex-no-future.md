---
id: apex-no-future
title: New @future methods
category: apex
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/apex-no-future
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_async_future_methods.htm
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_queueing_jobs.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

`@future` cannot take sObjects or other complex arguments, and a future cannot start another future. Generated stubs still reach for it because older samples do.

## Fix

Implement `Queueable` and call `System.enqueueJob`. Strict flags every new `@future`.

## Bad

```apex
@future
public static void later() {}
```

## Good

```apex
System.enqueueJob(new Later());
```

## Not checkable when

Existing `@future` methods that must stay for a managed package are a review exception, not a new method.
