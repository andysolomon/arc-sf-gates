# Agents working in arc-sf-gates

This repository is the linter. The rules are the product. Docs explain them. The pull-request gate runs them.

## When you change a rule

1. Change the visitor in `src/rules`. JavaScript rules use `create(context)` and ship through both `src/plugin.ts` (ESLint) and `src/oxlint.ts` (Oxlint). Apex and XML rules are ESLint-only, on the language plugins in `src/languages.ts`.
2. Add a bad case and a good case to the RuleTester in `test/`. JavaScript cases run twice, once in ESLint and once in Oxlint.
3. If the behavior is one of the 29 gates, update `docs/rules/<id>.md` and run `node scripts/render-index.mjs` so the README table matches.
4. Keep the diagnostic as the fix. Say what to write instead, and name the cheat that is not allowed (`SeeAllData`, empty catch, profile edit, `without sharing`, system mode, lowering the severity).
5. Do not connect this repo to a Salesforce org. Fixtures use synthetic ids such as `001000000000001AAA` and the host `example.test`.

## When you add a gate

A new gate needs a doc page with `id`, `title`, `category`, `kind` (`landmine` or `slop`), `severity` (`error` or `warn`), `status`, `runners`, `checkable`, `docs`, and `relatedSkills`. `recommended` stays the day-one error set plus the slop and profile warns. Put extra rules in `strict`.

## What you do not do to go green

Do not weaken a fixture so a rule stops firing. Do not mark a test `SeeAllData=true`. Do not catch and ignore a failure. Do not add `without sharing` so a query returns rows. Do not set `WITH SYSTEM_MODE`. Do not edit a profile to grant a field. Do not drop a rule's severity. Do not raise a baseline count. A baseline number only goes down.

## Parsers

Apex uses `@apexdevtools/apex-parser`. Do not switch to tree-sitter unless you also keep CI free of a native compile. XML is the small parser in `src/xml/parse.ts`. Oxlint does not parse Apex or XML. Do not pretend an Oxlint config covers them.

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, then the gate CLI on `examples/bad` (must fail) and `examples/good` (must pass).
