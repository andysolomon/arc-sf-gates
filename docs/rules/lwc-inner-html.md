---
id: lwc-inner-html
title: innerHTML in LWC
category: lwc
kind: landmine
severity: error
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/lwc-inner-html
  - oxlint:arc-sf-gates/lwc-inner-html
  - eslint-lwc:@lwc/lwc/no-inner-html
docs:
  - https://developer.salesforce.com/docs/platform/lwc/guide/security-lwc.html
relatedSkills:
  - experience-lwc-security-validate
---

## Why it bites

Assigning innerHTML bypasses the template and is how an agent renders a string a user typed. LWC's own ESLint rule covers the same hole. This gate repeats it so the fix text is in the lint result.

## Fix

Use a template expression or `textContent`. If HTML is required, sanitize it and use `lwc:dom="manual"`, then run `experience-lwc-security-validate`. Strict enables this rule. Recommended leaves it off so the day-one gate stays the governor and sharing set; turn strict on for LWC security.

## Bad

```xml
node.innerHTML = '<b>Sample</b>';
```

## Good

```javascript
node.textContent = 'Sample';
```

## Not checkable when

HTML assigned through a template expression that was already escaped is a review item. The rule flags the property write and `insertAdjacentHTML`.
