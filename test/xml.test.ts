import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import plugin from "../src/plugin.js";
import { xmlRules } from "../src/rules/xml.js";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  files: ["**/*.xml"],
  plugins: { "arc-sf-gates": plugin as never },
  language: "arc-sf-gates/xml",
});

function messageId(id: keyof typeof xmlRules): string {
  return Object.keys(xmlRules[id].meta.messages)[0] ?? "";
}

function run(id: keyof typeof xmlRules, valid: { code: string; filename: string }[], invalid: { code: string; filename: string }[]) {
  const errors = [{ messageId: messageId(id) }];
  tester.run(id, xmlRules[id] as never, {
    valid,
    invalid: invalid.map((item) => ({ ...item, errors })),
  });
}

const goodFlow = `<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>67.0</apiVersion>
    <label>Apply Order Names</label>
    <processType>AutoLaunchedFlow</processType>
    <loops>
        <name>Each_Order</name>
        <nextValueConnector><targetReference>Set_Name</targetReference></nextValueConnector>
        <noMoreValuesConnector><targetReference>Update_Orders</targetReference></noMoreValuesConnector>
    </loops>
    <assignments>
        <name>Set_Name</name>
        <connector><targetReference>Each_Order</targetReference></connector>
    </assignments>
    <recordUpdates>
        <name>Update_Orders</name>
        <faultConnector><targetReference>Log_Fault</targetReference></faultConnector>
    </recordUpdates>
    <assignments>
        <name>Log_Fault</name>
    </assignments>
</Flow>`;

const badFlow = `<?xml version="1.0" encoding="UTF-8"?>
<Flow xmlns="http://soap.sforce.com/2006/04/metadata">
    <apiVersion>67.0</apiVersion>
    <label>Create One By One</label>
    <processType>AutoLaunchedFlow</processType>
    <runInMode>SystemModeWithoutSharing</runInMode>
    <loops>
        <name>Each_Row</name>
        <nextValueConnector><targetReference>Create_One</targetReference></nextValueConnector>
    </loops>
    <recordCreates>
        <name>Create_One</name>
        <object>Account</object>
    </recordCreates>
</Flow>`;

run("flow-db-in-loop", [{ code: goodFlow, filename: "good.flow-meta.xml" }], [{ code: badFlow, filename: "bad.flow-meta.xml" }]);

run(
  "flow-system-context",
  [{ code: goodFlow, filename: "good.flow-meta.xml" }],
  [{ code: badFlow, filename: "bad.flow-meta.xml" }],
);

run(
  "meta-profiles-not-permsets",
  [{
    code: `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
    <fieldPermissions><editable>true</editable><field>Account.Name</field><readable>true</readable></fieldPermissions>
</PermissionSet>`,
    filename: "Order_Read.permissionset-meta.xml",
  }],
  [{
    code: `<?xml version="1.0" encoding="UTF-8"?>
<Profile xmlns="http://soap.sforce.com/2006/04/metadata">
    <fieldPermissions><editable>true</editable><field>Account.Name</field><readable>true</readable></fieldPermissions>
</Profile>`,
    filename: "Admin.profile-meta.xml",
  }],
);

run(
  "security-modify-all-data",
  [{
    code: `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
    <label>Order Read</label>
</PermissionSet>`,
    filename: "Order_Read.permissionset-meta.xml",
  }],
  [{
    code: `<?xml version="1.0" encoding="UTF-8"?>
<PermissionSet xmlns="http://soap.sforce.com/2006/04/metadata">
    <userPermissions><enabled>true</enabled><name>ModifyAllData</name></userPermissions>
</PermissionSet>`,
    filename: "Too_Broad.permissionset-meta.xml",
  }],
);

run(
  "meta-api-version-drift",
  [{ code: `<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata"><apiVersion>67.0</apiVersion></ApexClass>`, filename: "OrderReader.cls-meta.xml" }],
  [{ code: `<ApexClass xmlns="http://soap.sforce.com/2006/04/metadata"><apiVersion>66.0</apiVersion></ApexClass>`, filename: "Old.cls-meta.xml" }],
);

run(
  "meta-destructive-changes",
  [{ code: `<Package xmlns="http://soap.sforce.com/2006/04/metadata"><types><members>*</members><name>ApexClass</name></types></Package>`, filename: "package.xml" }],
  [{ code: `<Package xmlns="http://soap.sforce.com/2006/04/metadata"><types><members>OrderReader</members><name>ApexClass</name></types></Package>`, filename: "destructiveChanges.xml" }],
);
