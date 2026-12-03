---
id: integ-named-credentials
title: Callout URL written in source
category: integration
kind: landmine
severity: error
status: implemented
runners: [eslint, oxlint]
checkable:
  - eslint:arc-sf-gates/integ-named-credentials
  - eslint:arc-sf-gates/no-hardcoded-url
  - oxlint:arc-sf-gates/no-hardcoded-url
  - pmd:ApexInsecureEndpoint
  - pmd:ApexSuggestUsingNamedCred
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_callouts_named_credentials.htm
relatedSkills:
  - platform-apex-generate
---

## Why it bites

A host written in `setEndpoint('http://...')` is an org-specific endpoint and, on plain http, an open channel. Secrets next to it are worse. Agents paste the URL from the API doc they just read.

## Fix

Create a Named Credential and call `callout:Billing`. The Apex rule flags `setEndpoint` with an http(s) literal. The JavaScript rule flags http(s) string literals outside imports. Strict enables both. PMD's insecure-endpoint and named-credential rules are the Code Analyzer companions.

## Bad

```apex
request.setEndpoint('http://example.test/orders');
```

## Good

```apex
request.setEndpoint('callout:Billing');
```

## Not checkable when

A URL assembled from labels or cmdt is not a literal. Review those. `example.test` in the bad sample is a reserved example host, not a customer endpoint.
