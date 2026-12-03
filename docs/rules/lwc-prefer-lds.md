---
id: lwc-prefer-lds
title: Apex getRecord instead of LDS
category: lwc
kind: landmine
severity: warn
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/lwc-prefer-lds
  - oxlint:arc-sf-gates/lwc-prefer-lds
docs:
  - https://developer.salesforce.com/docs/platform/lwc/guide/data-ui-api.html
relatedSkills:
  - experience-lds-best-practices-apply
  - experience-lds-data-requirements-generate
---

## Why it bites

Lightning Data Service already caches a single record. An Apex method named `getRecord` duplicates that cache and skips the UI API.

## Fix

Import `getRecord` from `lightning/uiRecordApi`. Keep Apex when the read is not one record. Strict flags a file that imports `@salesforce/apex/...getRecord` and never imports `lightning/ui*`.

## Bad

```javascript
import getRecord from '@salesforce/apex/OrderController.getRecord';
```

## Good

```javascript
import { getRecord } from 'lightning/uiRecordApi';
```

## Not checkable when

Other Apex reads (`getOrders`, a filtered list) are not flagged. The rule matches the method name `getRecord` only.
