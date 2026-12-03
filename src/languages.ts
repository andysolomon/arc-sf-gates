import { APEX_VISITOR_KEYS, parseApex } from "./apex/parse.js";
import type { SfNode } from "./location.js";
import { SfSourceCode } from "./source-code.js";
import { XML_VISITOR_KEYS, parseXml } from "./xml/parse.js";

interface FileInput {
  path: string;
  body: string | Uint8Array;
}

function textOf(file: FileInput): string {
  return typeof file.body === "string" ? file.body : new TextDecoder().decode(file.body);
}

function language(
  parse: (source: string, path: string) => { ok: true; ast: SfNode } | { ok: false; errors: { message: string; line: number; column: number }[] },
  visitorKeys: Record<string, string[]>,
) {
  return {
    fileType: "text" as const,
    lineStart: 1 as const,
    columnStart: 0 as const,
    nodeTypeKey: "type",
    visitorKeys,
    validateLanguageOptions(): void {},
    parse(file: FileInput) {
      return parse(textOf(file), file.path);
    },
    createSourceCode(file: FileInput, input: { ast: SfNode }) {
      return new SfSourceCode({ text: textOf(file), ast: input.ast, visitorKeys });
    },
  };
}

export const apexLanguage = language(parseApex, APEX_VISITOR_KEYS);
export const xmlLanguage = language(parseXml, XML_VISITOR_KEYS);
