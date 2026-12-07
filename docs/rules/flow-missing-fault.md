---
id: flow-missing-fault
title: Flow data element without a fault path
category: flow
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/flow-missing-fault
  - flow:MissingFaultHandler
docs:
  - https://developer.salesforce.com/docs/platform/salesforce-code-analyzer/guide/rules-flow.html
relatedSkills:
  - automation-flow-generate
---

## Why it bites

Without a fault connector, a failed Get or Create ends the interview with a generic message. Agents leave the fault path empty because the happy path was the prompt.

## Fix

Connect `faultConnector` to a path that reads `$Flow.FaultMessage` and tells a user or writes a log. Strict requires it on record elements, action calls, and subflows.

## Bad

```xml
<recordCreates><name>Create_One</name><object>Account</object></recordCreates>
```

## Good

```xml
<recordUpdates><name>Update_Orders</name><faultConnector><targetReference>Log_Fault</targetReference></faultConnector></recordUpdates>
```

## Not checkable when

The rule checks that a connector exists, not that the fault path does anything useful.
