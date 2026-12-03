import type { SfNode } from "../location.js";

export interface RuleContext {
  report(descriptor: { node: SfNode; messageId: string }): void;
  sourceCode: {
    getText(node?: SfNode): string;
    getAncestors(node: SfNode): SfNode[];
  };
}

type Visitor = Record<string, (node: SfNode) => void>;

export function rule(
  messageId: string,
  description: string,
  create: (context: RuleContext) => Visitor,
) {
  return {
    meta: {
      type: "problem" as const,
      docs: { description },
      messages: { [messageId]: description },
      },
    create,
  };
}

export function inLoopBody(node: SfNode, context: RuleContext): boolean {
  return context.sourceCode.getAncestors(node).some((ancestor) => {
    if (!["ForStatement", "WhileStatement", "DoWhileStatement"].includes(ancestor.type)) return false;
    const body = ancestor.body as SfNode | null | undefined;
    if (!body?.range || !node.range) return false;
    return node.range[0] >= body.range[0] && node.range[1] <= body.range[1];
  });
}

export function receiverName(node: SfNode): string {
  const receiver = node.receiver as SfNode | undefined;
  if (!receiver) return "";
  if (receiver.type === "Identifier") return String(receiver.name ?? "");
  return receiver.text ?? "";
}

export function isSalesforceId(value: string): boolean {
  if (!/^[\da-z]{15}(?:[\da-z]{3})?$/i.test(value)) return false;
  if (!/\d/.test(value) || !/[a-z]/i.test(value)) return false;
  return value.length === 15 || value.length === 18;
}

export function annotationNamed(node: SfNode, name: string): SfNode | undefined {
  const annotations = (node.annotations as SfNode[] | undefined) ?? [];
  return annotations.find((annotation) => annotation.name?.toString().toLowerCase() === name.toLowerCase());
}

export function annotationValue(annotation: SfNode, key: string): string | undefined {
  const elements = (annotation.elements as SfNode[] | undefined) ?? [];
  const pair = elements.find((element) => element.key?.toString().toLowerCase() === key.toLowerCase());
  return pair ? String(pair.value ?? "") : undefined;
}

export function walk(node: SfNode | null | undefined, visit: (node: SfNode) => void): void {
  if (!node || typeof node !== "object" || !node.type) return;
  visit(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const item of value) if (isNode(item)) walk(item, visit);
    } else if (isNode(value)) walk(value, visit);
  }
}

function isNode(value: unknown): value is SfNode {
  return Boolean(value && typeof value === "object" && "type" in value);
}

export function childText(element: SfNode, name: string): string {
  const children = (element.children as SfNode[] | undefined) ?? [];
  const match = children.find((child) => child.type === "Element" && child.localName === name);
  if (!match) return "";
  const texts = ((match.children as SfNode[] | undefined) ?? []).filter((child) => child.type === "Text");
  return texts.map((child) => String(child.value ?? "")).join("").trim();
}

export function elementsNamed(node: SfNode, name: string): SfNode[] {
  const found: SfNode[] = [];
  const visit = (current: SfNode) => {
    if (current.type === "Element" && current.localName === name) found.push(current);
    for (const child of (current.children as SfNode[] | undefined) ?? []) visit(child);
  };
  visit(node);
  return found;
}
