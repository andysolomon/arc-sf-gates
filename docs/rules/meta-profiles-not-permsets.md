---
id: meta-profiles-not-permsets
title: Field permissions edited on a profile
category: metadata
kind: landmine
severity: warn
status: implemented
runners: [eslint]
checkable:
  - eslint:arc-sf-gates/meta-profiles-not-permsets
docs:
  - https://help.salesforce.com/s/articleView?id=platform.perm_sets_overview.htm&type=5
relatedSkills:
  - platform-permission-set-generate
  - platform-metadata-deploy
---

## Why it bites

Profiles are shared by everyone on that profile, and the XML is noisy in git. Agents edit the profile because that is where the field was visible in the org they inspected.

## Fix

Put `fieldPermissions` on a permission set and assign the set. Use `platform-permission-set-generate`. Recommended warns. Strict errors. A permission set that contains field permissions is allowed.

## Bad

```xml
<Profile><fieldPermissions><field>Account.Name</field><readable>true</readable></fieldPermissions></Profile>
```

## Good

```xml
<PermissionSet><fieldPermissions><field>Order.Name</field><readable>true</readable></fieldPermissions></PermissionSet>
```

## Not checkable when

Object permissions and user permissions on a profile are not this rule. Tab visibilities are not flagged.
