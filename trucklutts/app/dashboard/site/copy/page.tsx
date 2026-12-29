/**
 * @file Administration page for /dashboard/site/copy. It brings together the data and screen
 * sections used at this address; shared components handle the individual controls.
 */

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "@/lib/public-cache";
import { PageHeader } from "@/components/admin/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { Pager } from "@/components/ui/Pager";
import messages from "@/content/interface-copy.json";

/**
 * Loads the administrator's English text replacements. An unreadable saved value falls back to an
 * empty replacement list so the interface can keep its built-in wording.
 */
async function read(): Promise<Record<string, string>> {
  const row = await db.siteSetting.findUnique({ where: { key: "i18n.en" } });
  try {
    return row ? JSON.parse(row.value) : {};
  } catch {
    return {};
  }
}
/**
 * Saves only recognized interface messages after checking owner-level site access. Named
 * placeholders such as {name} must remain in the replacement so personal details can still be
 * inserted correctly.
 *
 * Other search pages' replacements are preserved; this form updates only the rows it submitted.
 */
async function save(form: FormData) {
  "use server";
  const { user } = await requireStaff("site", "/dashboard/site/copy");
  const saved = await read();
  for (const key of form.getAll("key").map(String)) {
    if (!messages.includes(key)) continue;
    const value = String(form.get(`copy:${key}`) ?? "")
      .trim()
      .slice(0, 4000);
    const placeholders = key.match(/\{\w+\}/g) ?? [];
    if (placeholders.some((token) => !value.includes(token)))
      redirect("/dashboard/site/copy?error=1");
    if (value && value !== key) saved[key] = value;
    else delete saved[key];
  }
  const value = JSON.stringify(saved);
  await db.siteSetting.upsert({
    where: { key: "i18n.en" },
    create: { key: "i18n.en", value, updatedById: user.id },
    update: { value, updatedById: user.id },
  });
  revalidatePath("/", "layout");
  redirect(
    `/dashboard/site/copy?q=${encodeURIComponent(String(form.get("q") ?? ""))}&page=${Number(form.get("page")) || 1}&saved=1`,
  );
}
/**
 * Builds the copy editor page from its current inputs and shared components. The returned screen
 * is displayed at this file's route.
 */
export default async function CopyEditor({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; saved?: string; error?: string }>;
}) {
  await requireStaff("site", "/dashboard/site/copy");
  const query = await searchParams;
  const saved = await read();
  const matching = messages.filter((text) =>
    text.toLowerCase().includes((query.q ?? "").toLowerCase()),
  );
  const totalPages = Math.max(1, Math.ceil(matching.length / 30));
  const page = Math.min(totalPages, Math.max(1, Number(query.page) || 1));
  return (
    <>
      <PageHeader
        title="English interface text"
        description="Edit shared page messages and labels. Keep placeholders such as {name} so customer details still appear."
        back={{ href: "/dashboard/site", label: "Site settings" }}
      />
      {query.saved && (
        <p role="status" className="mb-4">
          Interface text saved.
        </p>
      )}
      {query.error && (
        <p role="alert" className="mb-4 text-rust">
          Keep every original placeholder in the replacement text.
        </p>
      )}
      <form className="mb-5 flex gap-2">
        <label htmlFor="q" className="sr-only">
          Find interface text
        </label>
        <input
          id="q"
          name="q"
          defaultValue={query.q}
          className="input"
          placeholder="Find text or button label"
        />
        <button className="btn-ghost">Search</button>
      </form>
      <form action={save} className="space-y-4">
        <input type="hidden" name="q" value={query.q ?? ""} />
        <input type="hidden" name="page" value={page} />
        {matching.slice((page - 1) * 30, page * 30).map((key, index) => (
          <div key={key} className="card space-y-2 p-4">
            <input type="hidden" name="key" value={key} />
            <label className="label normal-case" htmlFor={`copy-${index}`}>
              {key}
            </label>
            <textarea
              id={`copy-${index}`}
              name={`copy:${key}`}
              rows={2}
              maxLength={4000}
              defaultValue={saved[key] ?? key}
              className="input"
            />
          </div>
        ))}
        <SubmitButton className="btn-primary">Save interface text</SubmitButton>
      </form>
      <div className="mt-6">
        <Pager
          page={page}
          perPage={30}
          total={matching.length}
          base="/dashboard/site/copy"
          params={{ q: query.q ?? "" }}
        />
      </div>
      <p className="mt-5 text-sm text-muted">
        Product descriptions and prices are in Lots; image captions are under each lot’s Image
        descriptions. Blog posts, guides and policies are in Pages &amp; posts. Spanish text is in
        Site settings → Translations.
      </p>
    </>
  );
}
