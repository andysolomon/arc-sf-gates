---
id: lwc-document-query
title: document.querySelector in LWC
category: lwc
kind: landmine
severity: error
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/lwc-document-query
  - oxlint:arc-sf-gates/lwc-document-query
  - eslint-lwc:@lwc/lwc/no-document-query
docs:
  - https://developer.salesforce.com/docs/platform/lwc/guide/create-dom.html
relatedSkills:
  - experience-lwc-security-validate
---

## Why it bites

The component does not own `document`. `document.querySelector` reaches outside the shadow tree and breaks under Locker.

## Fix

Put the element in the template and use `this.template.querySelector`. Strict enables this rule.

## Bad

```javascript
document.querySelector('#root');
```

## Good

```javascript
this.template.querySelector('section');
```

## Not checkable when

A library call that queries document inside a dependency is not this file.
