---
id: lwc-wire-stale-blank
title: Wire handler that ignores error
category: lwc
kind: landmine
severity: warn
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/lwc-wire-stale-blank
  - oxlint:arc-sf-gates/lwc-wire-stale-blank
docs:
  - https://developer.salesforce.com/docs/platform/lwc/guide/data-wire-service-about.html
relatedSkills:
  - experience-lds-best-practices-apply
---

## Why it bites

A wire function receives `{ data, error }`. If the handler only assigns when `data` is set, a later error leaves the previous record on screen, and the first error leaves the screen blank.

## Fix

Read `error`. Clear the field or show the message. Strict enables this as an error.

## Bad

```javascript
wired(result) {
  if (result.data) this.record = result.data;
}
```

## Good

```javascript
wired(result) {
  if (result.error) this.record = undefined;
  else this.record = result.data;
}
```

## Not checkable when

A wire on a property (`@wire(adapter) record;`) has no handler and is not flagged. A handler that mentions `.error` in a comment still counts as reading it; don't do that.
