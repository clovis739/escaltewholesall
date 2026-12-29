/**
 * @file Maintenance tool for collect interface copy. It runs outside the customer interface;
 * review its inputs and file or database writes before using it on production data.
 */

import ts from "typescript";
import fs from "node:fs/promises";
import path from "node:path";

const text = new Set<string>();
/**
 * Walks a source directory and collects literal public-interface messages. Admin screens are
 * skipped because this catalogue supplies the public copy editor.
 */
async function collect(dir: string) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "dashboard") await collect(file);
      continue;
    }
    if (!/\.tsx?$/.test(file)) continue;
    const source = ts.createSourceFile(
      file,
      await fs.readFile(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    /**
     * Checks a syntax-tree node for a translation key or TranslatedText label. Recursion finds
     * messages inside nested JSX without executing application code.
     */
    function visit(node: ts.Node) {
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(source) === "t" &&
        node.arguments[0] &&
        ts.isStringLiteralLike(node.arguments[0])
      )
        text.add(node.arguments[0].text);
      if (ts.isJsxAttribute(node) && node.name.getText(source) === "text" && node.initializer) {
        const value = ts.isJsxExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer;
        if (value && ts.isStringLiteralLike(value)) text.add(value.text);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
/**
 * Runs this file's collect interface copy maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point.
 */
async function main() {
  await collect("app");
  await collect("components");
  await fs.writeFile(
    "content/interface-copy.json",
    JSON.stringify([...text].filter((value) => value.trim()).sort(), null, 2) + "\n",
  );
  console.log(`Collected ${text.size} interface messages for the admin editor.`);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
