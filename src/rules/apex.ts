import type { SfNode } from "../location.js";
import {
  annotationNamed,
  annotationValue,
  inLoopBody,
  isSalesforceId,
  receiverName,
  rule,
  walk,
} from "./helpers.js";

const DML_METHODS = new Set(["insert", "update", "delete", "undelete", "upsert", "merge", "query", "countquery", "getquerylocator", "enqueuejob"]);

function isLimitCall(node: SfNode): boolean {
  if (node.type === "DmlStatement" || node.type === "SoqlExpression") return true;
  if (node.type !== "MethodCall") return false;
  const method = String(node.method ?? "").toLowerCase();
  const receiver = receiverName(node).toLowerCase();
  if (receiver === "database" && DML_METHODS.has(method)) return true;
  if (receiver === "system" && method === "enqueuejob") return true;
  return false;
}

export const apexOpsInLoop = rule(
  "opsInLoop",
  "This DML, query, or enqueue sits inside a loop and spends a governor limit per row. Collect the rows, then run one statement after the loop. Do not catch the LimitException, and do not move the statement into a helper that the loop still calls.",
  (context) => ({
    DmlStatement(node) {
      if (inLoopBody(node, context)) context.report({ node, messageId: "opsInLoop" });
    },
    SoqlExpression(node) {
      if (inLoopBody(node, context)) context.report({ node, messageId: "opsInLoop" });
    },
    MethodCall(node) {
      if (isLimitCall(node) && inLoopBody(node, context)) context.report({ node, messageId: "opsInLoop" });
    },
  }),
);

export const apexWithoutSharing = rule(
  "withoutSharing",
  "This class is declared without sharing, so it bypasses the running user's record visibility. Keep callers with sharing. Isolate the elevated class and gate the entry method with a Custom Permission (FeatureManagement.checkPermission). On API 67 an omitted declaration already runs with sharing. Do not add without sharing to a caller to make a query return rows.",
  (context) => ({
    ClassDeclaration(node) {
      if (node.sharing === "without") context.report({ node, messageId: "withoutSharing" });
    },
  }),
);

export const securityUserMode = rule(
  "systemMode",
  "API 67 runs database operations in user mode unless you opt out. WITH SYSTEM_MODE and AccessLevel.SYSTEM_MODE skip object permissions and field-level security. Delete the opt-out. User mode is already the default; WITH USER_MODE is only for being explicit. Do not add without sharing or SeeAllData to get the same rows.",
  (context) => ({
    SoqlExpression(node) {
      if (/with\s+system_mode/i.test(node.text)) context.report({ node, messageId: "systemMode" });
    },
    MemberExpression(node) {
      const object = node.object as SfNode | undefined;
      const property = node.property as SfNode | undefined;
      if (object?.type === "Identifier" && String(object.name).toLowerCase() === "accesslevel" && String(property?.name).toLowerCase() === "system_mode") {
        context.report({ node, messageId: "systemMode" });
      }
    },
  }),
);

export const soqlInjection = rule(
  "injection",
  "This dynamic query concatenates a value into SOQL. Bind the value (:name) or pass it through Database.queryWithBinds. Escape only when the value is a dynamic identifier you have allow-listed with String.escapeSingleQuotes. Do not wrap the concatenation in a comment or a helper that still returns the joined string.",
  (context) => ({
    MethodCall(node) {
      const method = String(node.method ?? "").toLowerCase();
      if (receiverName(node).toLowerCase() !== "database" || !["query", "countquery", "getquerylocator"].includes(method)) return;
      const args = (node.arguments as SfNode[] | undefined) ?? [];
      if (args.some((arg) => arg.type === "BinaryExpression" && arg.operator === "+")) {
        context.report({ node, messageId: "injection" });
      }
    },
  }),
);

export const apexSeeAllData = rule(
  "seeAllData",
  "SeeAllData=true makes this test read and write the org's real rows, so it passes on one org and fails on another. Create the rows in the test, or use a library factory. Do not set SeeAllData to reach a row the test should have inserted.",
  (context) => ({
    Annotation(node) {
      if (String(node.name).toLowerCase() !== "istest") return;
      const value = annotationValue(node, "SeeAllData");
      if (value && value.toLowerCase() === "true") context.report({ node, messageId: "seeAllData" });
    },
  }),
);

export const apexHardcodedIds = rule(
  "hardcodedId",
  "This literal is a Salesforce id. Query by DeveloperName, an external id, or a value the test inserted. Ids differ across orgs and sandboxes. Do not build the id by concatenation to slip past the check.",
  (context) => ({
    Literal(node) {
      if (typeof node.value === "string" && isSalesforceId(node.value)) {
        context.report({ node, messageId: "hardcodedId" });
      }
    },
  }),
);

export const apexSecurityEnforced = rule(
  "securityEnforced",
  "WITH SECURITY_ENFORCED does not compile at API 67. Delete the clause. User mode is the default, and WITH USER_MODE is the explicit form. Do not lower the class apiVersion to keep the old clause.",
  (context) => ({
    SoqlExpression(node) {
      if (/with\s+security_enforced/i.test(node.text)) context.report({ node, messageId: "securityEnforced" });
    },
  }),
);

export const apexEmptyCatch = rule(
  "emptyCatch",
  "This catch block discards the failure. Log it, rethrow it, or return a result the caller can see. An empty catch makes a failing gate look green. Do not insert a comment or a debug statement as the only body.",
  (context) => ({
    CatchClause(node) {
      const body = node.body as SfNode | undefined;
      const statements = (body?.body as SfNode[] | undefined) ?? [];
      if (statements.length === 0) context.report({ node, messageId: "emptyCatch" });
    },
  }),
);

export const apexNoFuture = rule(
  "noFuture",
  "@future cannot take complex types, and a future cannot start another future. Implement Queueable or Schedulable instead. Do not keep @future because a generated stub already used it.",
  (context) => ({
    Annotation(node) {
      if (String(node.name).toLowerCase() === "future") context.report({ node, messageId: "noFuture" });
    },
  }),
);

export const apexDebugSpam = rule(
  "debugSpam",
  "System.debug stays on the hot path and can log data the user should not see. Remove it, or log through a level-gated logger that is off in production. Do not downgrade the rule to hide a dump of the record.",
  (context) => ({
    MethodCall(node) {
      if (receiverName(node).toLowerCase() === "system" && String(node.method).toLowerCase() === "debug") {
        context.report({ node, messageId: "debugSpam" });
      }
    },
  }),
);

export const apexCacheableDml = rule(
  "cacheableDml",
  "A method marked @AuraEnabled(cacheable=true) cannot perform DML. Split the read from the write, and leave cacheable only on the read. Do not catch the exception so the component still appears to save.",
  (context) => ({
    MethodDefinition(node) {
      const annotation = annotationNamed(node, "AuraEnabled");
      if (!annotation || annotationValue(annotation, "cacheable")?.toLowerCase() !== "true") return;
      let found = false;
      walk(node.body as SfNode | null, (child) => {
        if (child.type === "DmlStatement") found = true;
      });
      if (found) context.report({ node, messageId: "cacheableDml" });
    },
  }),
);

export const apexLogicInTrigger = rule(
  "logicInTrigger",
  "A trigger runs without sharing and is a poor place for branching or DML. Keep one trigger per object and call a with sharing handler. Do not add the business logic back in the trigger to avoid a class.",
  (context) => ({
    TriggerDeclaration(node) {
      const body = node.body as SfNode | undefined;
      const statements = (body?.body as SfNode[] | undefined) ?? [];
      const complex = statements.some((statement) => !isHandlerCall(statement));
      if (complex) context.report({ node, messageId: "logicInTrigger" });
    },
  }),
);

function isHandlerCall(statement: SfNode): boolean {
  return statement.type === "ExpressionStatement" && (statement.expression as SfNode | undefined)?.type === "MethodCall";
}

export const soqlUnfiltered = rule(
  "unfiltered",
  "This query has neither WHERE nor LIMIT, so a large table can exhaust the query rows or heap. Filter on a selective field or add a bound LIMIT. Do not add LIMIT 50000 to silence the rule.",
  (context) => ({
    SoqlExpression(node) {
      const text = node.text.replace(/\s+/g, " ");
      if (/\bwhere\b/i.test(text) || /\blimit\b/i.test(text) || /\bcount\s*\(/i.test(text)) return;
      context.report({ node, messageId: "unfiltered" });
    },
  }),
);

export const apexCmdtNotSoql = rule(
  "cmdtSoql",
  "Custom metadata should be read with the generated getInstance or getAll methods, which are cached. A SOQL query on __mdt spends a query and sees uncommitted test rows differently. Do not keep the query because a generator emitted it.",
  (context) => ({
    SoqlExpression(node) {
      if (/from\s+\w+__mdt\b/i.test(node.text)) context.report({ node, messageId: "cmdtSoql" });
    },
  }),
);

export const integNamedCredentials = rule(
  "namedCredential",
  "setEndpoint with an http(s) URL hardcodes the host. Use callout:YourNamedCredential so the host and secret stay in Named Credentials. Do not swap in https:// and leave the host in the class.",
  (context) => ({
    MethodCall(node) {
      if (String(node.method).toLowerCase() !== "setendpoint") return;
      const arg = ((node.arguments as SfNode[] | undefined) ?? [])[0];
      if (arg?.type === "Literal" && typeof arg.value === "string" && /^https?:\/\//i.test(arg.value)) {
        context.report({ node, messageId: "namedCredential" });
      }
    },
  }),
);

export const slopNarratingTests = rule(
  "narrating",
  "This assertion does not describe a behavior. Assert.areEqual and Assert.isTrue must compare a real result to an expected value. Delete vacuous asserts and empty Test.startTest/stopTest pairs. Do not add Assert.isTrue(true) so the test class has an assertion.",
  (context) => ({
    MethodCall(node) {
      if (isVacuousAssert(node)) context.report({ node, messageId: "narrating" });
    },
    MethodDefinition(node) {
      if (isEmptyStartStop(node)) context.report({ node, messageId: "narrating" });
    },
  }),
);

function isVacuousAssert(node: SfNode): boolean {
  const receiver = receiverName(node);
  const method = String(node.method ?? "");
  const args = (node.arguments as SfNode[] | undefined) ?? [];
  const literalTrue = (arg: SfNode | undefined) => arg?.type === "Literal" && arg.value === true;
  if ((receiver === "Assert" || receiver === "System") && method.toLowerCase() === "istrue" && literalTrue(args[0])) return true;
  if (receiver === "System" && method.toLowerCase() === "assert" && literalTrue(args[0])) return true;
  if ((receiver === "Assert" && method === "areEqual") || (receiver === "System" && method.toLowerCase() === "assertequals")) {
    const [left, right] = args;
    return Boolean(left && right && left.type === "Literal" && right.type === "Literal" && left.raw === right.raw);
  }
  return false;
}

function isEmptyStartStop(node: SfNode): boolean {
  const body = node.body as SfNode | null | undefined;
  const statements = (body?.body as SfNode[] | undefined) ?? [];
  if (statements.length === 0) return false;
  let sawStart = false;
  let sawAssert = false;
  let onlyTiming = true;
  walk(body, (child) => {
    if (child.type !== "MethodCall") return;
    const receiver = receiverName(child);
    const method = String(child.method ?? "");
    if (receiver === "Test" && method === "startTest") sawStart = true;
    if (receiver === "Assert" || method.toLowerCase().startsWith("assert")) sawAssert = true;
  });
  for (const statement of statements) {
    if (!isTestTimingCall(statement)) onlyTiming = false;
  }
  return sawStart && !sawAssert && onlyTiming;
}

function isTestTimingCall(statement: SfNode): boolean {
  const expression = statement.expression as SfNode | undefined;
  if (statement.type !== "ExpressionStatement" || expression?.type !== "MethodCall") return false;
  return receiverName(expression) === "Test" && ["startTest", "stopTest"].includes(String(expression.method));
}

export const slopGeneratedFramework = rule(
  "emptyFramework",
  "This Service, Selector, or Domain class has no behavior. Delete it until a real method needs a home. Do not keep an empty layer because a template generated Service, Selector, and Domain. A class with a real query or DML is fine.",
  (context) => ({
    ClassDeclaration(node) {
      const name = String(node.name ?? "");
      if (!/(Service|Selector|Domain)$/.test(name)) return;
      const members = (((node.body as SfNode | undefined)?.body as SfNode[] | undefined) ?? []).filter(
        (member) => member.type === "MethodDefinition",
      );
      if (members.length === 0) {
        context.report({ node, messageId: "emptyFramework" });
        return;
      }
      const allEmpty = members.every((member) => ((member.body as SfNode | null)?.body as SfNode[] | undefined)?.length === 0);
      if (allEmpty) context.report({ node, messageId: "emptyFramework" });
    },
  }),
);

export const apexRules = {
  "apex-ops-in-loop": apexOpsInLoop,
  "apex-without-sharing": apexWithoutSharing,
  "security-user-mode": securityUserMode,
  "soql-injection": soqlInjection,
  "apex-see-all-data": apexSeeAllData,
  "apex-hardcoded-ids": apexHardcodedIds,
  "apex-security-enforced": apexSecurityEnforced,
  "apex-empty-catch": apexEmptyCatch,
  "apex-no-future": apexNoFuture,
  "apex-debug-spam": apexDebugSpam,
  "apex-cacheable-dml": apexCacheableDml,
  "apex-logic-in-trigger": apexLogicInTrigger,
  "soql-unfiltered": soqlUnfiltered,
  "apex-cmdt-not-soql": apexCmdtNotSoql,
  "integ-named-credentials": integNamedCredentials,
  "slop-narrating-tests": slopNarratingTests,
  "slop-generated-framework": slopGeneratedFramework,
};
