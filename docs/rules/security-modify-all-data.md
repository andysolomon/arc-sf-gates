---
id: security-modify-all-data
title: Modify All Data and View All Data
category: security
kind: landmine
severity: error
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/security-modify-all-data
docs:
  - https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/meta_permissionset.htm
relatedSkills:
  - platform-permission-set-generate
---

## Why it bites

ModifyAllData and ViewAllData apply to every object. Agents enable them so a test user or an integration user can see a row, and the permission set then ships to production.

## Fix

Grant the object and field permissions the feature needs. Strict flags `userPermissions` whose name is ModifyAllData or ViewAllData and whose enabled value is true.

## Bad

```xml
<userPermissions><enabled>true</enabled><name>ModifyAllData</name></userPermissions>
```

## Good

```xml
<fieldPermissions><field>Order.Name</field><readable>true</readable><editable>false</editable></fieldPermissions>
```

## Not checkable when

The same permissions granted through a profile UI and never retrieved as XML are outside the repo.
