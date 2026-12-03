import type { SfNode } from "../location.js";
import { childText, elementsNamed, rule } from "./helpers.js";

const DATABASE_ELEMENTS = new Set(["recordCreates", "recordUpdates", "recordDeletes", "recordLookups"]);

function byName(root: SfNode): Map<string, SfNode> {
  const map = new Map<string, SfNode>();
  for (const element of elementsNamed(root, "*")) {
    if (element.localName === "*") continue;
  }
  const visit = (node: SfNode) => {
    if (node.type === "Element") {
      const name = childText(node, "name");
      if (name) map.set(name, node);
    }
    for (const child of (node.children as SfNode[] | undefined) ?? []) visit(child);
  };
  visit(root);
  return map;
}

function connectorTargets(element: SfNode, includeNoMore = true): string[] {
  const targets: string[] = [];
  for (const child of (element.children as SfNode[] | undefined) ?? []) {
    if (child.type !== "Element") continue;
    const local = String(child.localName);
    if (!includeNoMore && local === "noMoreValuesConnector") continue;
    if (local === "targetReference") {
      const text = ((child.children as SfNode[] | undefined) ?? []).map((item) => item.value ?? "").join("").trim();
      if (text) targets.push(text);
    } else {
      targets.push(...connectorTargets(child, includeNoMore));
    }
  }
  return targets;
}

export const flowDbInLoop = rule(
  "dbInLoop",
  "This loop's path reaches a Get, Create, Update, or Delete Records element. Load the rows once, change them in the loop, and write the collection after the loop. Do not add a fault path as a substitute for bulkifying the DML.",
  (context) => ({
    Document(node) {
      const names = byName(node);
      for (const loop of elementsNamed(node, "loops")) {
        const start = childText(loop, "nextValueConnector") ? connectorTargets(
          (loop.children as SfNode[]).find((child) => child.localName === "nextValueConnector") ?? loop,
        ) : [];
        const next = ((loop.children as SfNode[] | undefined) ?? []).find((child) => child.localName === "nextValueConnector");
        const seeds = next ? connectorTargets(next) : start;
        const seen = new Set<string>([childText(loop, "name")]);
        const pending = [...seeds];
        while (pending.length > 0) {
          const current = pending.pop();
          if (!current || seen.has(current)) continue;
          seen.add(current);
          const element = names.get(current);
          if (!element) continue;
          if (DATABASE_ELEMENTS.has(String(element.localName))) {
            context.report({ node: element, messageId: "dbInLoop" });
            continue;
          }
          pending.push(...connectorTargets(element).filter((target) => target !== childText(loop, "name")));
        }
      }
    },
  }),
);

export const flowSystemContext = rule(
  "systemContext",
  "This flow runs in system context, so it can read and write records the running user cannot. Set the flow to user context. If a guest or internal step truly needs elevation, keep that step in a separate flow and document the permission it requires. Do not pick system context to make a Get Records element return rows.",
  (context) => ({
    Element(node) {
      if (node.localName !== "runInMode") return;
      const value = ((node.children as SfNode[] | undefined) ?? []).map((child) => child.value ?? "").join("");
      if (/SystemMode/i.test(value)) context.report({ node, messageId: "systemContext" });
    },
  }),
);

export const flowMissingFault = rule(
  "missingFault",
  "This data or action element has no fault connector. A failed element then shows a generic error and the interview stops. Connect a fault path that logs $Flow.FaultMessage or tells the user what failed. Do not add an empty assignment as the fault path.",
  (context) => ({
    Element(node) {
      const local = String(node.localName);
      if (!["recordCreates", "recordUpdates", "recordDeletes", "recordLookups", "actionCalls", "subflows"].includes(local)) return;
      const hasFault = ((node.children as SfNode[] | undefined) ?? []).some((child) => child.localName === "faultConnector");
      if (!hasFault) context.report({ node, messageId: "missingFault" });
    },
  }),
);

export const metaProfilesNotPermsets = rule(
  "profiles",
  "Field permissions are edited on a profile. Put them on a permission set and assign that set. Profile edits collide in git and are hard to review. Do not copy the fieldPermissions block into the profile to make a deploy succeed.",
  (context) => ({
    Document(node) {
      const root = ((node.children as SfNode[] | undefined) ?? []).find((child) => child.type === "Element");
      if (root?.localName !== "Profile") return;
      for (const permissions of elementsNamed(node, "fieldPermissions")) {
        context.report({ node: permissions, messageId: "profiles" });
      }
    },
  }),
);

export const securityModifyAllData = rule(
  "modifyAll",
  "ModifyAllData or ViewAllData grants access to every object, not one feature. Remove it and grant the object permissions the feature needs. Do not enable it so a test user can see rows.",
  (context) => ({
    Element(node) {
      if (node.localName !== "userPermissions") return;
      const name = childText(node, "name");
      const enabled = childText(node, "enabled");
      if ((name === "ModifyAllData" || name === "ViewAllData") && enabled.toLowerCase() === "true") {
        context.report({ node, messageId: "modifyAll" });
      }
    },
  }),
);

export const metaApiVersionDrift = rule(
  "apiDrift",
  "This apiVersion is not 67.0, the version these gates assume. API 67 runs Apex in user mode, treats omitted sharing as with sharing, and rejects WITH SECURITY_ENFORCED. Align the file with sfdx-project.json sourceApiVersion. Do not lower the version to keep an old clause compiling.",
  (context) => ({
    Element(node) {
      if (node.localName !== "apiVersion") return;
      const value = ((node.children as SfNode[] | undefined) ?? []).map((child) => String(child.value ?? "")).join("").trim();
      if (value && value !== "67.0") context.report({ node, messageId: "apiDrift" });
    },
  }),
);

export const metaDestructiveChanges = rule(
  "destructive",
  "This file is a destructive change manifest. Deleting metadata from an agent commit needs a human review of what is removed. Move the deletion to an explicit, reviewed manifest and do not generate destructiveChanges.xml to clean up a failed deploy.",
  (context) => ({
    Document(node) {
      const path = String(node.path ?? "");
      if (/destructiveChanges/i.test(path)) context.report({ node, messageId: "destructive" });
    },
  }),
);

export const xmlRules = {
  "flow-db-in-loop": flowDbInLoop,
  "flow-system-context": flowSystemContext,
  "flow-missing-fault": flowMissingFault,
  "meta-profiles-not-permsets": metaProfilesNotPermsets,
  "security-modify-all-data": securityModifyAllData,
  "meta-api-version-drift": metaApiVersionDrift,
  "meta-destructive-changes": metaDestructiveChanges,
};
