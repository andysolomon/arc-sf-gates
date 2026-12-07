import { ApexLexer, ApexParser, CaseInsensitiveInputStream } from "@apexdevtools/apex-parser";
import { CommonTokenStream, ErrorListener } from "antlr4";

import { lineStarts, spanFrom, type SfNode } from "../location.js";

interface SyntaxError {
  message: string;
  line: number;
  column: number;
}

interface RuleNode {
  ruleIndex: number;
  start: { start: number; stop: number };
  stop?: { start: number; stop: number };
  children?: unknown[];
}

type Sharing = "with" | "without" | "inherited" | null;

class CollectingErrorListener extends (ErrorListener as new () => object) {
  readonly errors: SyntaxError[] = [];

  syntaxError(
    _recognizer: unknown,
    _offendingSymbol: unknown,
    line: number,
    column: number,
    message: string,
  ): void {
    this.errors.push({ message, line, column });
  }
}

export function parseApex(
  source: string,
  filePath: string,
): { ok: true; ast: SfNode } | { ok: false; errors: SyntaxError[] } {
  const listener = new CollectingErrorListener();
  const lexer = new ApexLexer(new CaseInsensitiveInputStream(source));
  const tokens = new CommonTokenStream(lexer);
  const parser = new ApexParser(tokens);
  lexer.removeErrorListeners();
  parser.removeErrorListeners();
  lexer.addErrorListener(listener as never);
  parser.addErrorListener(listener as never);

  const entry = filePath.endsWith(".trigger") ? "triggerUnit" : "compilationUnit";
  const tree = parser[entry]() as RuleNode;
  if (listener.errors.length > 0) return { ok: false, errors: listener.errors };

  const starts = lineStarts(source);
  const ast =
    entry === "triggerUnit"
      ? convertTrigger(tree, parser, source, starts)
      : convertCompilation(tree, parser, source, starts);
  return { ok: true, ast };
}

function ruleName(parser: ApexParser, node: RuleNode): string {
  return parser.ruleNames[node.ruleIndex] ?? "unknown";
}

function isRule(value: unknown): value is RuleNode {
  return Boolean(value && typeof value === "object" && "ruleIndex" in value && (value as RuleNode).ruleIndex >= 0);
}

function rules(node: RuleNode): RuleNode[] {
  return (node.children ?? []).filter(isRule);
}

function named(parser: ApexParser, node: RuleNode, name: string): RuleNode[] {
  return rules(node).filter((child) => ruleName(parser, child) === name);
}

function textOf(source: string, node: RuleNode): string {
  const end = (node.stop?.stop ?? node.start.stop) + 1;
  return source.slice(node.start.start, end);
}

function finish(type: string, node: RuleNode, source: string, starts: number[], fields: Record<string, unknown>): SfNode {
  return { type, ...spanFrom(source, starts, node.start.start, (node.stop?.stop ?? node.start.stop) + 1), ...fields };
}

function identifier(node: RuleNode, source: string, starts: number[]): SfNode {
  return finish("Identifier", node, source, starts, { name: textOf(source, node) });
}

function convertCompilation(root: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const body = named(parser, root, "typeDeclaration").map((declaration) =>
    convertType(declaration, parser, source, starts),
  );
  return finish("Program", root, source, starts, { body });
}

function convertTrigger(root: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const ids = named(parser, root, "id");
  const block = named(parser, root, "triggerBlock")[0];
  const statements = block
    ? named(parser, block, "triggerBlockMember").map((member) =>
        convertStatement(named(parser, member, "statement")[0] ?? member, parser, source, starts),
      )
    : [];
  const body = block
    ? finish("Block", block, source, starts, { body: statements })
    : finish("Block", root, source, starts, { body: [] });
  const trigger = finish("TriggerDeclaration", root, source, starts, {
    id: ids[0] ? identifier(ids[0], source, starts) : undefined,
    body,
  });
  return finish("Program", root, source, starts, { body: [trigger] });
}

function convertType(node: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const classNode = named(parser, node, "classDeclaration")[0];
  if (!classNode) return finish("UnsupportedType", node, source, starts, {});
  const modifiers = named(parser, node, "modifier").map((modifier) => textOf(source, modifier));
  const annotations = named(parser, node, "modifier").flatMap((modifier) =>
    named(parser, modifier, "annotation").map((annotation) => convertAnnotation(annotation, parser, source, starts)),
  );
  const id = named(parser, classNode, "id")[0];
  const classBody = named(parser, classNode, "classBody")[0];
  const members = classBody
    ? named(parser, classBody, "classBodyDeclaration").map((member) =>
        convertMember(member, parser, source, starts),
      )
    : [];
  return finish("ClassDeclaration", node, source, starts, {
    id: id ? identifier(id, source, starts) : undefined,
    name: id ? textOf(source, id) : "",
    sharing: sharingOf(modifiers),
    annotations,
    body: classBody
      ? finish("ClassBody", classBody, source, starts, { body: members.filter(Boolean) })
      : finish("ClassBody", node, source, starts, { body: [] }),
  });
}

function sharingOf(modifiers: string[]): Sharing {
  const joined = modifiers.join(" ").replace(/\s+/g, " ").toLowerCase();
  if (joined.includes("without sharing")) return "without";
  if (joined.includes("inherited sharing")) return "inherited";
  if (/\bwith sharing\b/.test(joined)) return "with";
  return null;
}

function convertMember(node: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode | undefined {
  const member = named(parser, node, "memberDeclaration")[0];
  const method = member && named(parser, member, "methodDeclaration")[0];
  if (!method) return undefined;
  const modifiers = named(parser, node, "modifier");
  const annotations = modifiers.flatMap((modifier) =>
    named(parser, modifier, "annotation").map((annotation) => convertAnnotation(annotation, parser, source, starts)),
  );
  const id = named(parser, method, "id")[0];
  const block = named(parser, method, "block")[0];
  return finish("MethodDefinition", node, source, starts, {
    id: id ? identifier(id, source, starts) : undefined,
    name: id ? textOf(source, id) : "",
    annotations,
    body: block ? convertBlock(block, parser, source, starts) : null,
  });
}

function convertAnnotation(node: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const id = named(parser, node, "id")[0];
  const pairs = named(parser, node, "elementValuePairs").flatMap((group) =>
    named(parser, group, "elementValuePair").map((pair) => {
      const key = named(parser, pair, "id")[0];
      const valueNode = rules(pair).find((child) => ruleName(parser, child) !== "id");
      return finish("AnnotationPair", pair, source, starts, {
        key: key ? textOf(source, key) : "",
        value: valueNode ? textOf(source, valueNode).trim() : "",
      });
    }),
  );
  return finish("Annotation", node, source, starts, {
    name: id ? textOf(source, id) : "",
    elements: pairs,
  });
}

function convertBlock(node: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const body = named(parser, node, "statement").map((statement) =>
    convertStatement(statement, parser, source, starts),
  );
  return finish("Block", node, source, starts, { body });
}

function convertStatement(node: RuleNode | undefined, parser: ApexParser, source: string, starts: number[]): SfNode {
  if (!node) return { type: "EmptyStatement", loc: emptyLoc(), range: [0, 0], text: "" };
  const name = ruleName(parser, node);
  if (name === "statement" || name === "expressionStatement" || name === "localVariableDeclarationStatement") {
    const inner = rules(node)[0];
    if (inner && inner !== node) return convertStatement(inner, parser, source, starts);
  }
  if (name === "block") return convertBlock(node, parser, source, starts);
  if (name === "forStatement") {
    const body = named(parser, node, "statement")[0];
    const control = named(parser, node, "forControl")[0];
    const expressions = control
      ? named(parser, control, "enhancedForControl").flatMap((enhanced) =>
          named(parser, enhanced, "expression").map((expression) => convertExpression(expression, parser, source, starts)),
        )
      : [];
    return finish("ForStatement", node, source, starts, {
      body: body ? convertStatement(body, parser, source, starts) : null,
      control: control ? finish("ForControl", control, source, starts, { expressions }) : null,
    });
  }
  if (name === "whileStatement") {
    const body = named(parser, node, "statement")[0];
    return finish("WhileStatement", node, source, starts, {
      body: body ? convertStatement(body, parser, source, starts) : null,
    });
  }
  if (name === "doWhileStatement") {
    const body = named(parser, node, "statement")[0];
    return finish("DoWhileStatement", node, source, starts, {
      body: body ? convertStatement(body, parser, source, starts) : null,
    });
  }
  if (name === "ifStatement") {
    const branches = named(parser, node, "statement");
    return finish("IfStatement", node, source, starts, {
      consequent: branches[0] ? convertStatement(branches[0], parser, source, starts) : null,
      alternate: branches[1] ? convertStatement(branches[1], parser, source, starts) : null,
    });
  }
  if (name === "tryStatement") {
    const block = named(parser, node, "block")[0];
    const handler = named(parser, node, "catchClause")[0];
    return finish("TryStatement", node, source, starts, {
      block: block ? convertBlock(block, parser, source, starts) : null,
      handler: handler ? convertCatch(handler, parser, source, starts) : null,
    });
  }
  if (name === "returnStatement") {
    const expression = named(parser, node, "expression")[0];
    return finish("ReturnStatement", node, source, starts, {
      expression: expression ? convertExpression(expression, parser, source, starts) : null,
    });
  }
  if (isDml(name)) {
    return finish("DmlStatement", node, source, starts, { operation: name.replace("Statement", "") });
  }
  if (name === "localVariableDeclaration") {
    const expressions = named(parser, node, "variableDeclarators").flatMap((declarators) =>
      named(parser, declarators, "variableDeclarator").flatMap((declarator) => named(parser, declarator, "expression")),
    );
    return finish("VariableDeclaration", node, source, starts, {
      expressions: expressions.map((expression) => convertExpression(expression, parser, source, starts)),
    });
  }
  if (name === "expression") {
    const expression = convertExpression(node, parser, source, starts);
    return finish("ExpressionStatement", node, source, starts, { expression });
  }
  const inner = rules(node)[0];
  if (inner) return convertStatement(inner, parser, source, starts);
  return finish("OtherStatement", node, source, starts, {});
}

function convertCatch(node: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const block = named(parser, node, "block")[0];
  return finish("CatchClause", node, source, starts, {
    body: block ? convertBlock(block, parser, source, starts) : finish("Block", node, source, starts, { body: [] }),
  });
}

function convertExpression(node: RuleNode, parser: ApexParser, source: string, starts: number[]): SfNode {
  const name = ruleName(parser, node);
  if (name === "primary" || name === "literal" || name === "soqlLiteral" || name === "query" || name === "soslLiteral") {
    return convertPrimary(name === "primary" ? node : wrapPrimary(node), parser, source, starts, node);
  }
  const children = rules(node);
  const soql = children.find((child) => ["soqlLiteral", "query", "soslLiteral"].includes(ruleName(parser, child)));
  if (soql && children.length === 1) return soqlExpression(soql, source, starts);
  const call = children.find((child) => ruleName(parser, child) === "dotMethodCall");
  const receiver = children.find((child) => ruleName(parser, child) === "expression");
  if (call && receiver) return methodCall(node, receiver, call, parser, source, starts);
  const anyId = children.find((child) => ruleName(parser, child) === "anyId");
  if (receiver && anyId && !call) {
    return finish("MemberExpression", node, source, starts, {
      object: convertExpression(receiver, parser, source, starts),
      property: identifier(anyId, source, starts),
    });
  }
  const expressions = children.filter((child) => ruleName(parser, child) === "expression");
  if (expressions.length === 2 && textOf(source, node).includes("+")) {
    return finish("BinaryExpression", node, source, starts, {
      operator: "+",
      left: convertExpression(expressions[0], parser, source, starts),
      right: convertExpression(expressions[1], parser, source, starts),
    });
  }
  if (expressions.length === 1 && children.length === 1) {
    return convertExpression(expressions[0], parser, source, starts);
  }
  if (children.length === 1) return convertExpression(children[0], parser, source, starts);
  return finish("Expression", node, source, starts, {});
}

function wrapPrimary(node: RuleNode): RuleNode {
  return node;
}

function convertPrimary(
  node: RuleNode,
  parser: ApexParser,
  source: string,
  starts: number[],
  origin: RuleNode = node,
): SfNode {
  const name = ruleName(parser, origin);
  if (name === "soqlLiteral" || name === "query" || name === "soslLiteral") return soqlExpression(origin, source, starts);
  if (name === "literal") return literal(origin, source, starts);
  const literalNode = named(parser, node, "literal")[0];
  if (literalNode) return literal(literalNode, source, starts);
  const soql = ["soqlLiteral", "query", "soslLiteral"]
    .map((rule) => named(parser, node, rule)[0])
    .find(Boolean);
  if (soql) return soqlExpression(soql, source, starts);
  const id = named(parser, node, "id")[0] ?? named(parser, node, "anyId")[0];
  if (id && rules(node).length === 1) return identifier(id, source, starts);
  const nested = rules(node)[0];
  if (nested) return convertExpression(nested, parser, source, starts);
  return finish("Expression", node, source, starts, {});
}

function literal(node: RuleNode, source: string, starts: number[]): SfNode {
  const raw = textOf(source, node);
  let value: string | number | boolean | null = raw;
  if (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2) {
    value = raw.slice(1, -1).replace(/\\'/g, "'");
  } else if (raw === "true") value = true;
  else if (raw === "false") value = false;
  else if (raw === "null") value = null;
  else if (/^-?\d+(\.\d+)?$/.test(raw)) value = Number(raw);
  return finish("Literal", node, source, starts, { value, raw });
}

function soqlExpression(node: RuleNode, source: string, starts: number[]): SfNode {
  return finish("SoqlExpression", node, source, starts, {});
}

function methodCall(
  node: RuleNode,
  receiver: RuleNode,
  call: RuleNode,
  parser: ApexParser,
  source: string,
  starts: number[],
): SfNode {
  const method = named(parser, call, "anyId")[0];
  const args = named(parser, call, "expressionList").flatMap((list) =>
    named(parser, list, "expression").map((expression) => convertExpression(expression, parser, source, starts)),
  );
  return finish("MethodCall", node, source, starts, {
    receiver: convertExpression(receiver, parser, source, starts),
    method: method ? textOf(source, method) : "",
    arguments: args,
  });
}

function isDml(name: string): boolean {
  return ["insertStatement", "updateStatement", "deleteStatement", "undeleteStatement", "upsertStatement", "mergeStatement"].includes(
    name,
  );
}

function emptyLoc() {
  return { start: { line: 1, column: 0 }, end: { line: 1, column: 0 } };
}

export const APEX_VISITOR_KEYS: Record<string, string[]> = {
  Program: ["body"],
  ClassDeclaration: ["id", "annotations", "body"],
  ClassBody: ["body"],
  Identifier: [],
  MethodDefinition: ["id", "annotations", "body"],
  Annotation: ["elements"],
  AnnotationPair: [],
  Block: ["body"],
  ForStatement: ["body", "control"],
  ForControl: ["expressions"],
  WhileStatement: ["body"],
  DoWhileStatement: ["body"],
  IfStatement: ["consequent", "alternate"],
  TryStatement: ["block", "handler"],
  CatchClause: ["body"],
  DmlStatement: [],
  SoqlExpression: [],
  MethodCall: ["receiver", "arguments"],
  MemberExpression: ["object", "property"],
  BinaryExpression: ["left", "right"],
  Literal: [],
  Expression: [],
  ExpressionStatement: ["expression"],
  VariableDeclaration: ["expressions"],
  ReturnStatement: ["expression"],
  TriggerDeclaration: ["id", "body"],
  OtherStatement: [],
  EmptyStatement: [],
  UnsupportedType: [],
};
