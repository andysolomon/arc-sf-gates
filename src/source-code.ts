import { TextSourceCodeBase, VisitNodeStep } from "@eslint/plugin-kit";

import type { SfNode } from "./location.js";

interface SourceOptions {
  text: string;
  ast: SfNode;
  visitorKeys: Record<string, string[]>;
}

export class SfSourceCode extends TextSourceCodeBase {
  visitorKeys: Record<string, string[]>;
  readonly #parents = new WeakMap<object, SfNode>();

  constructor({ text, ast, visitorKeys }: SourceOptions) {
    super({ text, ast });
    this.visitorKeys = visitorKeys;
    this.#index(ast, undefined);
  }

  getParent(node: SfNode): SfNode | undefined {
    return this.#parents.get(node);
  }

  *traverse(): Generator<InstanceType<typeof VisitNodeStep>> {
    yield* this.#walk(this.ast as SfNode);
  }

  #index(node: SfNode, parent: SfNode | undefined): void {
    if (parent) this.#parents.set(node, parent);
    for (const child of this.#children(node)) this.#index(child, node);
  }

  #children(node: SfNode): SfNode[] {
    const keys = this.visitorKeys[node.type] ?? [];
    const children: SfNode[] = [];
    for (const key of keys) {
      const value = node[key];
      if (Array.isArray(value)) {
        for (const item of value) {
          if (isNode(item)) children.push(item);
        }
      } else if (isNode(value)) {
        children.push(value);
      }
    }
    return children;
  }

  *#walk(node: SfNode): Generator<InstanceType<typeof VisitNodeStep>> {
    yield new VisitNodeStep({ target: node, phase: 1, args: [node] });
    for (const child of this.#children(node)) yield* this.#walk(child);
    yield new VisitNodeStep({ target: node, phase: 2, args: [node] });
  }
}

function isNode(value: unknown): value is SfNode {
  return Boolean(value && typeof value === "object" && "type" in value && "range" in value);
}
