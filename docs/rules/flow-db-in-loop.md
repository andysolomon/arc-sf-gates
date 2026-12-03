---
id: flow-db-in-loop
title: Flow data element inside a loop
category: flow
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/flow-db-in-loop
  - flow:DbInLoop
docs:
  - https://developer.salesforce.com/docs/platform/salesforce-code-analyzer/guide/rules-flow.html
relatedSkills:
  - automation-flow-generate
---

## Why it bites

Get, Create, Update, and Delete Records inside a loop spend a governor count per item. Code Analyzer calls this `flow:DbInLoop`. Agents wire the Create element as the loop's next element because the screen they copied did it one row at a time.

## Fix

Get the collection once. Assign fields inside the loop. Create, update, or delete the collection after the loop. The ESLint rule walks connectors from `nextValueConnector` and flags a data element reached before the loop repeats.

## Bad

```xml
<loops><name>Each_Row</name><nextValueConnector><targetReference>Create_One</targetReference></nextValueConnector></loops>
```

## Good

```xml
<loops><name>Each_Order</name><nextValueConnector><targetReference>Set_Name</targetReference></nextValueConnector><noMoreValuesConnector><targetReference>Update_Orders</targetReference></noMoreValuesConnector></loops>
```

## Not checkable when

A data element reached only through a subflow is not walked. A fault connector is not treated as the loop body.
