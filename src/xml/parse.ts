import { lineStarts, positionAt, spanFrom, type SfNode, type SourceLocation } from "../location.js";

export const XML_VISITOR_KEYS: Record<string, string[]> = {
  Document: ["children"],
  Element: ["attributes", "children"],
  Attribute: [],
  Text: [],
};

export function parseXml(source: string, filePath = ""): { ok: true; ast: SfNode } | { ok: false; errors: { message: string; line: number; column: number }[] } {
  try {
    const parser = new XmlParser(source, filePath);
    return { ok: true, ast: parser.parse() };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, errors: [{ message, line: 1, column: 0 }] };
  }
}

class XmlParser {
  readonly #source: string;
  readonly #starts: number[];
  readonly #path: string;
  #index = 0;

  constructor(source: string, filePath: string) {
    this.#source = source;
    this.#starts = lineStarts(source);
    this.#path = filePath;
  }

  parse(): SfNode {
    const children: SfNode[] = [];
    this.#skipBom();
    while (this.#index < this.#source.length) {
      this.#skipMisc();
      if (this.#index >= this.#source.length) break;
      if (this.#source.startsWith("<", this.#index)) children.push(this.#element());
      else this.#fail("Expected an element");
    }
    return {
      type: "Document",
      path: this.#path,
      children,
      ...this.#span(0, this.#source.length),
    };
  }

  #element(): SfNode {
    const start = this.#index;
    this.#expect("<");
    if (this.#source.startsWith("!", this.#index) || this.#source.startsWith("?", this.#index)) {
      this.#skipUntil(">");
      return { type: "Text", value: "", ...this.#span(start, this.#index) };
    }
    const name = this.#name();
    const attributes: SfNode[] = [];
    while (this.#index < this.#source.length && !this.#source.startsWith(">", this.#index) && !this.#source.startsWith("/>", this.#index)) {
      this.#skipSpace();
      if (this.#source.startsWith(">", this.#index) || this.#source.startsWith("/>", this.#index)) break;
      attributes.push(this.#attribute());
    }
    let children: SfNode[] = [];
    if (this.#source.startsWith("/>", this.#index)) {
      this.#index += 2;
    } else {
      this.#expect(">");
      children = this.#children();
      this.#expect("</");
      this.#name();
      this.#skipSpace();
      this.#expect(">");
    }
    return {
      type: "Element",
      name,
      localName: localName(name),
      attributes,
      children,
      ...this.#span(start, this.#index),
    };
  }

  #children(): SfNode[] {
    const children: SfNode[] = [];
    while (this.#index < this.#source.length && !this.#source.startsWith("</", this.#index)) {
      if (this.#source.startsWith("<!--", this.#index)) {
        this.#skipUntil("-->");
        continue;
      }
      if (this.#source.startsWith("<![CDATA[", this.#index)) {
        const start = this.#index;
        this.#index += 9;
        const end = this.#source.indexOf("]]>", this.#index);
        const value = this.#source.slice(this.#index, end === -1 ? this.#source.length : end);
        this.#index = end === -1 ? this.#source.length : end + 3;
        children.push({ type: "Text", value, ...this.#span(start, this.#index) });
        continue;
      }
      if (this.#source.startsWith("<", this.#index)) {
        children.push(this.#element());
        continue;
      }
      const start = this.#index;
      while (this.#index < this.#source.length && this.#source[this.#index] !== "<") this.#index += 1;
      const value = this.#source.slice(start, this.#index);
      if (value.trim()) children.push({ type: "Text", value: decode(value.trim()), ...this.#span(start, this.#index) });
    }
    return children;
  }

  #attribute(): SfNode {
    const start = this.#index;
    const name = this.#name();
    this.#skipSpace();
    this.#expect("=");
    this.#skipSpace();
    const quote = this.#source[this.#index];
    if (quote !== '"' && quote !== "'") this.#fail("Attribute value must be quoted");
    this.#index += 1;
    const valueStart = this.#index;
    while (this.#index < this.#source.length && this.#source[this.#index] !== quote) this.#index += 1;
    const value = decode(this.#source.slice(valueStart, this.#index));
    this.#index += 1;
    return { type: "Attribute", name, value, ...this.#span(start, this.#index) };
  }

  #name(): string {
    const start = this.#index;
    while (this.#index < this.#source.length && /[\w:.-]/.test(this.#source[this.#index])) this.#index += 1;
    if (start === this.#index) this.#fail("Expected a name");
    return this.#source.slice(start, this.#index);
  }

  #skipMisc(): void {
    for (;;) {
      this.#skipSpace();
      if (this.#source.startsWith("<!--", this.#index)) {
        this.#skipUntil("-->");
        continue;
      }
      if (this.#source.startsWith("<?", this.#index) || this.#source.startsWith("<!", this.#index)) {
        this.#skipUntil(">");
        continue;
      }
      break;
    }
  }

  #skipSpace(): void {
    while (this.#index < this.#source.length && /\s/.test(this.#source[this.#index])) this.#index += 1;
  }

  #skipBom(): void {
    if (this.#source.charCodeAt(0) === 0xfeff) this.#index = 1;
  }

  #skipUntil(token: string): void {
    const at = this.#source.indexOf(token, this.#index);
    this.#index = at === -1 ? this.#source.length : at + token.length;
  }

  #expect(token: string): void {
    if (!this.#source.startsWith(token, this.#index)) this.#fail(`Expected ${token}`);
    this.#index += token.length;
  }

  #fail(message: string): never {
    const position = positionAt(this.#starts, this.#index);
    throw new Error(`${message} at ${position.line}:${position.column}`);
  }

  #span(start: number, end: number): { loc: SourceLocation; range: [number, number]; text: string } {
    return spanFrom(this.#source, this.#starts, start, end);
  }
}

export function localName(name: string): string {
  const parts = name.split(":");
  return parts[parts.length - 1] ?? name;
}

function decode(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
