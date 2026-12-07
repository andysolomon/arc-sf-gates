import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import plugin from "../src/plugin.js";
import { apexRules } from "../src/rules/apex.js";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  files: ["**/*.{cls,trigger}"],
  plugins: { "arc-sf-gates": plugin as never },
  language: "arc-sf-gates/apex",
});

function messageId(id: keyof typeof apexRules): string {
  return Object.keys(apexRules[id].meta.messages)[0] ?? "";
}

function run(
  id: keyof typeof apexRules,
  valid: string[],
  invalid: { code: string; errors?: number; filename?: string }[],
  filename = "Example.cls",
) {
  const idOfMessage = messageId(id);
  tester.run(id, apexRules[id] as never, {
    valid: valid.map((code) => ({ code, filename })),
    invalid: invalid.map((item) => ({
      code: item.code,
      filename: item.filename ?? filename,
      errors: Array.from({ length: item.errors ?? 1 }, () => ({ messageId: idOfMessage })),
    })),
  });
}

run(
  "apex-ops-in-loop",
  [
    "public class Bulk { public void save(List<Account> rows) { insert rows; } }",
    "public class Iter { public void read() { for (Account row : [SELECT Id FROM Account LIMIT 10]) { row.Name = 'A'; } } }",
  ],
  [
    { code: "public class LoopDml { public void save(List<Account> rows) { for (Account row : rows) { insert row; } } }" },
    { code: "public class LoopQuery { public void read(List<Account> rows) { for (Account row : rows) { List<Contact> people = [SELECT Id FROM Contact WHERE AccountId = :row.Id]; } } }" },
  ],
);

run(
  "apex-without-sharing",
  [
    "public with sharing class Kept { public void read() { List<Account> rows = [SELECT Id FROM Account LIMIT 1]; } }",
    "public class Omitted { public void read() { List<Account> rows = [SELECT Id FROM Account LIMIT 1]; } }",
    "public inherited sharing class Flexible { }",
  ],
  [{ code: "public without sharing class Elevated { public void read() { List<Account> rows = [SELECT Id FROM Account LIMIT 1]; } }" }],
);

run(
  "security-user-mode",
  ["public class UserMode { public void read() { List<Account> rows = [SELECT Id FROM Account WITH USER_MODE LIMIT 1]; } }"],
  [
    { code: "public class Escaped { public void read() { List<Account> rows = [SELECT Id FROM Account WITH SYSTEM_MODE]; } }" },
    { code: "public class Level { public void save(List<Account> rows) { Database.insert(rows, AccessLevel.SYSTEM_MODE); } }" },
  ],
);

run(
  "soql-injection",
  ["public class Bound { public void read(String name) { List<Account> rows = [SELECT Id FROM Account WHERE Name = :name LIMIT 5]; } }"],
  [{ code: "public class Injected { public void read(String name) { Database.query('SELECT Id FROM Account' + name); } }" }],
);

run(
  "apex-see-all-data",
  ["@IsTest public class Isolated { @IsTest static void buildsRows() { insert new Account(Name = 'Sample'); } }"],
  [{ code: "@IsTest(SeeAllData=true) public class OrgData { @IsTest static void readsOrg() { Account row = [SELECT Id FROM Account LIMIT 1]; } }" }],
);

run(
  "apex-hardcoded-ids",
  ["public class ByName { public Id read() { return [SELECT Id FROM Account WHERE Name = 'Sample' LIMIT 1].Id; } }"],
  [{ code: "public class Pasted { public Id read() { return '001000000000001AAA'; } }" }],
);

run(
  "apex-security-enforced",
  ["public class Current { public void read() { List<Account> rows = [SELECT Id FROM Account WITH USER_MODE LIMIT 1]; } }"],
  [{ code: "public class Retired { public void read() { List<Account> rows = [SELECT Id FROM Account WITH SECURITY_ENFORCED]; } }" }],
);

run(
  "apex-empty-catch",
  ["public class Logged { public void save() { try { insert new Account(Name = 'Sample'); } catch (DmlException error) { throw error; } } }"],
  [{ code: "public class Swallowed { public void save() { try { insert new Account(Name = 'Sample'); } catch (Exception error) {} } }" }],
);

run(
  "apex-no-future",
  ["public class Later { public static void enqueue() { System.enqueueJob(new Later()); } }"],
  [{ code: "public class OldAsync { @future public static void later() {} }" }],
);

run(
  "apex-debug-spam",
  ["public class Quiet { public void read() { List<Account> rows = [SELECT Id FROM Account LIMIT 1]; } }"],
  [{ code: "public class Noisy { public void read(Account row) { System.debug(row); } }" }],
);

run(
  "apex-cacheable-dml",
  ["public class ReadOnly { @AuraEnabled(cacheable=true) public static List<Account> read() { return [SELECT Id FROM Account LIMIT 1]; } }"],
  [{ code: "public class Writes { @AuraEnabled(cacheable=true) public static void save() { insert new Account(Name = 'Sample'); } }" }],
);

run(
  "apex-logic-in-trigger",
  ["trigger OrderTrigger on Order (before insert) { OrderTriggerHandler.run(Trigger.new); }"],
  [{ code: "trigger OrderTrigger on Order (before insert) { if (Trigger.isInsert) { insert Trigger.new; } }", filename: "OrderTrigger.trigger" }],
  "OrderTrigger.trigger",
);

run(
  "soql-unfiltered",
  ["public class Filtered { public void read() { List<Account> rows = [SELECT Id FROM Account WHERE Name = 'Sample' LIMIT 20]; } }"],
  [{ code: "public class Wide { public void read() { List<Account> rows = [SELECT Id FROM Account]; } }" }],
);

run(
  "apex-cmdt-not-soql",
  ["public class Cached { public void read() { FeatureToggle__mdt row = FeatureToggle__mdt.getInstance('Default'); } }"],
  [{ code: "public class Queried { public void read() { FeatureToggle__mdt row = [SELECT DeveloperName FROM FeatureToggle__mdt LIMIT 1]; } }" }],
);

run(
  "integ-named-credentials",
  ["public class Named { public void send() { HttpRequest request = new HttpRequest(); request.setEndpoint('callout:Billing'); } }"],
  [{ code: "public class Hardcoded { public void send() { HttpRequest request = new HttpRequest(); request.setEndpoint('http://example.test/orders'); } }" }],
);

run(
  "slop-narrating-tests",
  ["@IsTest public class Real { @IsTest static void checksName() { Account row = new Account(Name = 'Sample'); Assert.areEqual('Sample', row.Name); } }"],
  [
    { code: "@IsTest public class Vacuous { @IsTest static void passes() { Assert.isTrue(true); } }" },
    { code: "@IsTest public class Timed { @IsTest static void passes() { Test.startTest(); Test.stopTest(); } }" },
  ],
);

run(
  "slop-generated-framework",
  ["public class OrderService { public List<Order> read(Id accountId) { return [SELECT Id FROM Order WHERE AccountId = :accountId LIMIT 50]; } }"],
  [{ code: "public class OrderService { public List<Order> read(Id accountId) {} }" }],
);
