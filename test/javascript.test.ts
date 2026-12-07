import { RuleTester as EslintTester } from "eslint";
import { RuleTester as OxlintTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";

import babelParser from "@babel/eslint-parser";

import { javascriptRules } from "../src/rules/javascript.js";

EslintTester.describe = describe;
EslintTester.it = it;
OxlintTester.describe = describe;
OxlintTester.it = it;

const eslint = new EslintTester({
  files: ["**/*.js"],
  languageOptions: {
    parser: babelParser,
    parserOptions: {
      requireConfigFile: false,
      babelOptions: {
        babelrc: false,
        configFile: false,
        parserOpts: { plugins: [["decorators", { decoratorsBeforeExport: true }]] },
      },
    },
    sourceType: "module",
    ecmaVersion: "latest",
  },
});

const oxlint = new OxlintTester();

function messageId(id: keyof typeof javascriptRules): string {
  return Object.keys(javascriptRules[id].meta?.messages ?? {})[0] ?? "";
}

function run(id: keyof typeof javascriptRules, valid: string[], invalid: string[]) {
  const errors = [{ messageId: messageId(id) }];
  const cases = {
    valid,
    invalid: invalid.map((code) => ({ code, errors })),
  };
  eslint.run(id, javascriptRules[id] as never, cases);
  oxlint.run(`arc-sf-gates/${id}`, javascriptRules[id] as never, cases);
}

run(
  "lwc-inner-html",
  ["export function render(node) { node.textContent = 'Sample'; }"],
  ["export function render(node) { node.innerHTML = '<b>Sample</b>'; }"],
);

run(
  "lwc-document-query",
  ["export function read(template) { return template.querySelector('section'); }"],
  ["export function read() { return document.querySelector('#root'); }"],
);

run(
  "no-hardcoded-id",
  ["export const name = 'Sample Account';"],
  ["export const id = '001000000000001AAA';"],
);

run(
  "no-hardcoded-url",
  ["export const endpoint = 'callout:Billing';"],
  ["export const endpoint = 'http://example.test/orders';"],
);

run(
  "lwc-wire-stale-blank",
  [
    `import { LightningElement, wire } from 'lwc';
     export default class RecordCard extends LightningElement {
       @wire(getRecord, { recordId: '$recordId' })
       wired(result) { if (result.error) { this.record = undefined; } else { this.record = result.data; } }
     }`,
  ],
  [
    `import { LightningElement, wire } from 'lwc';
     export default class RecordCard extends LightningElement {
       @wire(getRecord, { recordId: '$recordId' })
       wired(result) { if (result.data) { this.record = result.data; } }
     }`,
  ],
);

run(
  "lwc-prefer-lds",
  ["import { getRecord } from 'lightning/uiRecordApi'; export const adapter = getRecord;"],
  ["import getRecord from '@salesforce/apex/OrderController.getRecord'; export default getRecord;"],
);

run(
  "lwc-cacheable-apex",
  [
    `import read from '@salesforce/apex/OrderController.read';
     export function load(ids) { return read({ ids }); }`,
  ],
  [
    `import read from '@salesforce/apex/OrderController.read';
     export function load(ids) { for (const id of ids) { read({ id }); } }`,
  ],
);
