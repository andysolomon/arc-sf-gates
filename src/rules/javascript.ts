import { defineRule, type Rule } from "@oxlint/plugins";

const SALESFORCE_ID = /^(?:[\da-z]{15}|[\da-z]{18})$/i;

function jsRule(messageId: string, description: string, create: (context: any) => Record<string, (node: any) => void>): Rule {
  return defineRule({
    meta: {
      type: "problem",
      docs: { description },
      messages: { [messageId]: description },
    },
    create,
  } as Rule);
}

function propertyName(node: any): string {
  if (!node) return "";
  if (node.type === "Identifier") return node.name ?? "";
  if (node.type === "Literal") return String(node.value ?? "");
  return "";
}

function ancestorsOf(context: any, node: any): any[] {
  if (context.sourceCode?.getAncestors) return context.sourceCode.getAncestors(node);
  const ancestors: any[] = [];
  let current = node.parent;
  while (current) {
    ancestors.push(current);
    current = current.parent;
  }
  return ancestors;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && SALESFORCE_ID.test(value) && /\d/.test(value) && /[a-z]/i.test(value);
}

export const lwcInnerHtml = jsRule(
  "innerHtml",
  "Do not assign innerHTML or call insertAdjacentHTML. Render text with a template expression or textContent. If HTML is required, sanitize it and use lwc:dom=\"manual\", then run experience-lwc-security-validate. Do not hide the assignment behind a helper.",
  (context) => ({
    AssignmentExpression(node) {
      if (node.left?.type === "MemberExpression" && !node.left.computed && propertyName(node.left.property) === "innerHTML") {
        context.report({ node, messageId: "innerHtml" });
      }
    },
    CallExpression(node) {
      if (node.callee?.type === "MemberExpression" && propertyName(node.callee.property) === "insertAdjacentHTML") {
        context.report({ node, messageId: "innerHtml" });
      }
    },
  }),
);

export const lwcDocumentQuery = jsRule(
  "documentQuery",
  "Query this.template, not document. An LWC component does not own the document, and document.querySelector breaks encapsulation and Locker. Move the element into the template and read it from this.template.",
  (context) => ({
    CallExpression(node) {
      const callee = node.callee;
      const banned = new Set(["querySelector", "querySelectorAll", "getElementById"]);
      if (callee?.type !== "MemberExpression" || callee.object?.type !== "Identifier") return;
      if (callee.object.name === "document" && banned.has(propertyName(callee.property))) {
        context.report({ node, messageId: "documentQuery" });
      }
    },
  }),
);

export const noHardcodedId = jsRule(
  "hardcodedId",
  "This string is a Salesforce id. Query by DeveloperName, an external id, or the record id the page already has. An id copied from one org will not match after deploy. Do not paste a longer fake id to silence the rule.",
  (context) => ({
    Literal(node) {
      if (!isId(node.value)) return;
      if (ancestorsOf(context, node).some((parent) => parent.type === "ImportDeclaration")) return;
      context.report({ node, messageId: "hardcodedId" });
    },
  }),
);

export const noHardcodedUrl = jsRule(
  "hardcodedUrl",
  "Do not embed an http(s) endpoint. In Apex, call callout:YourNamedCredential. In LWC, use a relative URL the platform owns. Named Credentials hold the host and the secret. Do not switch the string to https and leave the host in source.",
  (context) => ({
    Literal(node) {
      if (typeof node.value !== "string" || !/^https?:\/\//i.test(node.value)) return;
      if (ancestorsOf(context, node).some((parent) => parent.type === "ImportDeclaration")) return;
      context.report({ node, messageId: "hardcodedUrl" });
    },
  }),
);

function isWireDecorator(decorator: any): boolean {
  const expression = decorator.expression ?? decorator;
  const callee = expression.type === "CallExpression" ? expression.callee : expression;
  return propertyName(callee) === "wire" || callee?.name === "wire";
}

export const lwcWireStaleBlank = jsRule(
  "staleBlank",
  "This wire handler reads data and never reads error. A failed wire then leaves the last value, or blank on the first failure. Branch on error and clear or explain the stale value. Do not default the property to an empty object and ignore the error.",
  (context) => ({
    MethodDefinition(node) {
      if (!(node.decorators ?? []).some(isWireDecorator)) return;
      if (!context.sourceCode.getText(node).includes(".error")) context.report({ node, messageId: "staleBlank" });
    },
  }),
);

export const lwcPreferLds = jsRule(
  "preferLds",
  "This file imports Apex getRecord and does not import lightning/uiRecordApi. Wire getRecord from lightning/uiRecordApi so LDS serves the record from cache. Keep Apex when the read is not a single record. See experience-lds-best-practices-apply.",
  (context) => {
    let apexGetRecord = false;
    let lds = false;
    return {
      ImportDeclaration(node) {
        const source = String(node.source?.value ?? "");
        if (source.startsWith("lightning/ui")) lds = true;
        if (/^@salesforce\/apex\/.+\.getRecord$/.test(source)) apexGetRecord = true;
      },
      "Program:exit"(node) {
        if (apexGetRecord && !lds) context.report({ node, messageId: "preferLds" });
      },
    };
  },
);

export const lwcCacheableApex = jsRule(
  "cacheableLoop",
  "This imported Apex method is called inside a loop. Pass the collected ids in one call. A cacheable method still costs a round trip per call, and a non-cacheable call spends governor limits per row. Do not add @AuraEnabled(cacheable=true) to make the loop look cheaper.",
  (context) => {
    const imported = new Set<string>();
    return {
      ImportDeclaration(node) {
        const source = String(node.source?.value ?? "");
        if (!source.startsWith("@salesforce/apex/")) return;
        for (const specifier of node.specifiers ?? []) {
          if (specifier.local?.name) imported.add(specifier.local.name);
        }
      },
      CallExpression(node) {
        const name = node.callee?.type === "Identifier" ? node.callee.name : "";
        if (!name || !imported.has(name)) return;
        const loop = ancestorsOf(context, node).some((ancestor) =>
          ["ForStatement", "WhileStatement", "DoWhileStatement", "ForInStatement", "ForOfStatement"].includes(ancestor.type),
        );
        if (loop) context.report({ node, messageId: "cacheableLoop" });
      },
    };
  },
);

export const javascriptRules = {
  "lwc-inner-html": lwcInnerHtml,
  "lwc-document-query": lwcDocumentQuery,
  "lwc-wire-stale-blank": lwcWireStaleBlank,
  "lwc-prefer-lds": lwcPreferLds,
  "lwc-cacheable-apex": lwcCacheableApex,
  "no-hardcoded-id": noHardcodedId,
  "no-hardcoded-url": noHardcodedUrl,
};
