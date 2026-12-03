---
id: apex-callout-uncommitted-work
title: Callout after uncommitted work
category: apex
kind: landmine
severity: error
status: review-only
runners: []
checkable: []
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_callouts.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

A callout after uncommitted DML throws `System.CalloutException`. Agents insert a row, then call the endpoint, because that is the order they described in a comment.

## Fix

Do the callout first, or move the callout to a Queueable that runs after the transaction commits. Do not catch the exception and continue.

## Bad

```apex
insert row;
request.setEndpoint('callout:Billing');
new Http().send(request);
```

## Good

```apex
System.enqueueJob(new BillingCallout(row.Id));
```

## Not checkable when

v1 does not implement this rule. Callouts and DML in one method, across helpers, or after a savepoint need a human or a path-sensitive checker. The catalog entry is the review checklist.
