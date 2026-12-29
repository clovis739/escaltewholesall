/**
 * @file Checks translations during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import ts from "typescript";
import { PrismaClient } from "@prisma/client";
import { ES } from "../i18n/es";
import { ES_MX } from "../i18n/es-mx";
import ES_COMPLETE from "../i18n/es-complete.json";

/**
 * Runs this file's audit translations maintenance workflow. Setup, processing and cleanup belong
 * here so the operation can be followed from one entry point. Its database work reads saved site
 * setting, page or article records.
 */
async function main() {
  const db = new PrismaClient();
  try {
    const row = await db.siteSetting.findUnique({ where: { key: "i18n.es" } });
    const dictionary = { ...ES, ...ES_MX, ...ES_COMPLETE, ...(row ? JSON.parse(row.value) : {}) };
    const groups: Record<string, Set<string>> = {};
    /**
     * Provides the add step used by audit translations.
     */
    const add = (group: string, text: string) => {
      const normalized = text.replace(/\s+/g, " ").trim();
      if (
        /[a-zA-Z]/.test(normalized) &&
        !dictionary[text] &&
        !dictionary[normalized] &&
        !/^(https?:|\/|#[a-f\d]|[a-z-]+:)/i.test(normalized)
      )
        (groups[group] ??= new Set()).add(text.trim());
    };
    /**
     * Provides the scan step used by audit translations.
     */
    async function scan(dir: string) {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (/dashboard|components\/admin/.test(path)) continue;
        if (entry.isDirectory()) await scan(path);
        else if (/\.tsx$/.test(path)) {
          const source = ts.createSourceFile(
            path,
            await readFile(path, "utf8"),
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TSX,
          );
          /**
           * Provides the visit step used by audit translations.
           */
          const visit = (node: ts.Node) => {
            if (ts.isJsxText(node)) add("rawUI", node.text);
            if (
              ts.isCallExpression(node) &&
              /^(t|tr)$/.test(node.expression.getText(source)) &&
              node.arguments[0] &&
              ts.isStringLiteralLike(node.arguments[0])
            )
              add("missingUI", node.arguments[0].text);
            if (
              ts.isJsxAttribute(node) &&
              /^(placeholder|aria-label|title|alt)$/.test(node.name.getText(source)) &&
              node.initializer &&
              ts.isStringLiteral(node.initializer)
            )
              add("rawUI", node.initializer.text);
            if (
              ts.isJsxAttribute(node) &&
              /^(text|bodyLabel|submitLabel|message|description|label|pendingText)$/.test(
                node.name.getText(source),
              ) &&
              node.initializer
            ) {
              const value = ts.isStringLiteral(node.initializer)
                ? node.initializer
                : ts.isJsxExpression(node.initializer)
                  ? node.initializer.expression
                  : undefined;
              if (value && ts.isStringLiteral(value)) add("missingUI", value.text);
            }
            if (ts.isConditionalExpression(node))
              for (const branch of [node.whenTrue, node.whenFalse])
                if (ts.isStringLiteral(branch) && branch.text.includes(" "))
                  add("conditionalUI", branch.text);
            if (
              ts.isPropertyAssignment(node) &&
              /^(title|text|message|description|label)$/.test(node.name.getText(source)) &&
              ts.isStringLiteral(node.initializer)
            )
              add("dataUI", node.initializer.text);
            ts.forEachChild(node, visit);
          };
          visit(source);
        }
      }
    }
    await scan("app");
    await scan("components");
    const catalog = JSON.parse(await readFile("data/truckloads/catalog.json", "utf8"));
    for (const category of catalog.categories) add("categories", category.name);
    for (const product of catalog.products) {
      for (const key of ["name", "description", "program", "pallet_height", "availability_label"])
        if (product[key]) add("catalog", product[key]);
      if (product.condition.source_text) add("catalog", product.condition.source_text);
      for (const image of product.images) {
        add("images", image.alt);
        add("images", image.description);
      }
      for (const text of product.excluded_contents) add("catalog", text);
      for (const observation of product.specification_observations)
        for (const [label, value] of Object.entries(observation.fields)) {
          add("catalogFacts", label);
          add("catalogFacts", String(value));
        }
    }
    /**
     * Provides the walk step used by audit translations.
     */
    const walk = (group: string, value: unknown, key = "") => {
      if (
        /^(id|slug|href|url|src|cover|coverAlt|author|type|icon|image|date|updated|publishedAt|status|createdAt|updatedAt)$/.test(
          key,
        )
      )
        return;
      if (typeof value === "string") {
        if (/[A-Za-z].*\s/.test(value) || /^(title|text|q|a|h|label|category)$/.test(key))
          add(group, value);
      } else if (Array.isArray(value)) value.forEach((item) => walk(group, item, key));
      else if (value && typeof value === "object")
        for (const [k, item] of Object.entries(value)) walk(group, item, k);
    };
    for (const entry of await db.contentEntry.findMany({ where: { status: "PUBLISHED" } })) {
      for (const key of ["title", "excerpt", "category"] as const)
        walk("articles", entry[key], key);
      walk("articles", JSON.parse(entry.blocks));
      walk("articles", JSON.parse(entry.meta));
    }
    for (const setting of await db.siteSetting.findMany({ where: { key: { not: "i18n.es" } } }))
      walk("settings", JSON.parse(setting.value));
    await mkdir(".tmp", { recursive: true });
    await writeFile(
      ".tmp/es-missing.json",
      JSON.stringify(
        Object.fromEntries(Object.entries(groups).map(([key, values]) => [key, [...values]])),
        null,
        2,
      ),
    );
    console.log(
      Object.fromEntries(Object.entries(groups).map(([key, values]) => [key, values.size])),
    );
  } finally {
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
