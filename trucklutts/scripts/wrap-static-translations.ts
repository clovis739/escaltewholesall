/**
 * @file Maintenance tool for wrap static translations. It runs outside the customer interface;
 * review its inputs and file or database writes before using it on production data.
 */

import { readFile, writeFile, readdir } from "node:fs/promises";
import ts from "typescript";

/**
 * Provides the decode step used by wrap static translations.
 */
const decode = (text: string) =>
  text
    .replace(/&(?:apos|#39|#x27);/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<");
/**
 * Provides the scan step used by wrap static translations.
 */
async function scan(dir: string) {
  let count = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (/dashboard|components\/admin|BrandMark|TranslatedText/.test(path)) continue;
    if (entry.isDirectory()) {
      count += await scan(path);
      continue;
    }
    if (!/\.tsx$/.test(path)) continue;
    let text = await readFile(path, "utf8");
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const edits: { start: number; end: number; text: string }[] = [];
    /**
     * Provides the visit step used by wrap static translations.
     */
    const visit = (node: ts.Node) => {
      if (ts.isJsxText(node) && /[a-zA-Z]{2}/.test(node.text)) {
        const trimmed = decode(node.text.replace(/\s+/g, " ").trim());
        if (
          trimmed &&
          !/^(Nova|Stock|Escalate|WHOLESALE|Google|Facebook|LinkedIn|X)$/.test(trimmed)
        ) {
          const spaces = !/\n/.test(node.text);
          const value = `${spaces && /^\s/.test(node.text) ? " " : ""}${trimmed}${spaces && /\s$/.test(node.text) ? " " : ""}`;
          edits.push({
            start: node.pos,
            end: node.end,
            text: `<TranslatedText text={${JSON.stringify(value)}} />`,
          });
        }
      }
      if (
        ts.isJsxAttribute(node) &&
        /^(aria-label|title|placeholder|alt)$/.test(node.name.getText(source)) &&
        node.initializer &&
        ts.isStringLiteral(node.initializer)
      ) {
        let ancestor: ts.Node | undefined = node.parent;
        let scoped = false;
        while (ancestor) {
          if (
            (ts.isFunctionDeclaration(ancestor) ||
              ts.isArrowFunction(ancestor) ||
              ts.isFunctionExpression(ancestor)) &&
            /const\s*\{[^}]*\bt\b[^}]*\}\s*=\s*(?:await\s+)?(?:getI18n|useI18n)\(/.test(
              ancestor.getText(source),
            )
          )
            scoped = true;
          ancestor = ancestor.parent;
        }
        if (scoped && /[a-zA-Z]{2}/.test(node.initializer.text))
          edits.push({
            start: node.initializer.getStart(source),
            end: node.initializer.end,
            text: `{t(${JSON.stringify(decode(node.initializer.text))})}`,
          });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    if (edits.length) {
      edits
        .sort((a, b) => b.start - a.start)
        .forEach((edit) => {
          text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
        });
      if (edits.some((edit) => edit.text.includes("<TranslatedText"))) {
        const directive = /^(["']use client["'];?\s*)/.exec(text);
        const position = directive ? directive[0].length : 0;
        text =
          text.slice(0, position) +
          'import { TranslatedText } from "@/components/TranslatedText";\n' +
          text.slice(position);
      }
      await writeFile(path, text);
      count += edits.length;
    }
  }
  return count;
}
/**
 * Runs this file's wrap static translations maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point.
 */
async function main() {
  console.log(
    `Connected ${(await scan("app")) + (await scan("components"))} static labels to locale-aware SSR translation.`,
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
