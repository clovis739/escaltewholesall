"use client";

/**
 * @file Provides the lot form interface used for lot form. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import { useActionState, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { CONDITIONS, LOT_SIZES } from "@/lib/format";
import { groupCategories } from "@/lib/taxonomy";
import { PhotoPicker } from "@/components/lot/PhotoPicker";
import { Select } from "@/components/ui/Select";
import { Card } from "@/components/admin/Card";
import { SaveBar } from "@/components/admin/SaveBar";

type Cat = {
  id: string;
  name: string;
  group?: string;
  subcategories: { id: string; name: string }[];
};
type State = { error?: string } | undefined;

const TABS = [
  { id: "general", label: "General" },
  { id: "inventory", label: "Inventory" },
  { id: "shipping", label: "Shipping" },
  { id: "manifest", label: "Manifest" },
] as const;
type Tab = (typeof TABS)[number]["id"];
export type LotDefaults = {
  id?: string;
  title?: string;
  description?: string;
  categoryId?: string;
  subcategoryId?: string | null;
  condition?: string;
  price?: number;
  originalPrice?: number;
  shipsFrom?: string;
  palletCount?: number;
  weightLbs?: number;
  available?: number;
  manifest?: string;
  lotSize?: string;
  source?: string;
  brand?: string;
  images?: string[];
};

/**
 * Create / edit a lot, laid out like WooCommerce's product editor: name and description, a
 * "Product data" box with tabs, and Publish / categories / images on the right, plus a sticky SaveBar. Field names and validation are
 * unchanged (createLot / updateLot in src/app/actions/seller.ts).
 */
export function LotForm({
  categories,
  brands = [],
  action,
  defaults = {},
  submitLabel,
}: {
  categories: Cat[];
  /**
   * Brands already used on lots (suggestions).
   */
  brands?: string[];
  /**
   * Sources already used on lots (suggestions, added to the standard list).
   */
  sources?: string[];
  action: (s: State, fd: FormData) => Promise<State>;
  defaults?: LotDefaults;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const [catId, setCatId] = useState(defaults.categoryId ?? "");
  const subs = categories.find((c) => c.id === catId)?.subcategories ?? [];
  const grouped = groupCategories(categories.map((c) => ({ ...c, group: c.group ?? "" })));
  const editing = !!defaults.id;
  const [tab, setTab] = useState<Tab>("general");
  /** Props for one tab panel: hidden unless chosen, but always in the form so every field submits. */
  const panel = (id: Tab) => ({
    "data-tab": id,
    role: "tabpanel",
    id: `panel-${id}`,
    "aria-labelledby": `tab-${id}`,
    hidden: tab !== id,
  });

  return (
    <form action={formAction} className="min-w-0">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
      {state?.error && (
        <p role="alert" className="mb-4 rounded-xl bg-rust/10 p-3 text-sm font-medium text-rust">
          {state.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card>
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="title">
                  Product name
                </label>
                <input
                  id="title"
                  name="title"
                  defaultValue={defaults.title}
                  className="input py-3 text-lg font-semibold"
                  placeholder="e.g. Small Kitchen Appliances Pallet"
                  required
                  minLength={5}
                  maxLength={140}
                />
              </div>
              <div>
                <label className="label" htmlFor="description">
                  Product description
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={5}
                  defaultValue={defaults.description}
                  className="input resize-y"
                  placeholder="Packaging, grading notes, pickup options…"
                  required
                  minLength={20}
                />
                <p className="mt-1 text-xs text-muted">At least 20 characters.</p>
              </div>
            </div>
          </Card>

          <Card title="Product data" padded={false}>
            <div
              className="grid md:grid-cols-[11rem_minmax(0,1fr)]"
              onInvalidCapture={(e) => {
                // A required field on another tab: show that tab so the browser can point at it.
                const panel = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
                const t = panel?.dataset.tab as Tab | undefined;
                if (t && t !== tab) flushSync(() => setTab(t));
              }}
            >
              <div
                role="tablist"
                aria-label="Product data"
                className="flex gap-1 overflow-x-auto border-b border-line bg-sand/40 p-2 md:flex-col md:border-b-0 md:border-r"
              >
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`tab-${t.id}`}
                    aria-selected={tab === t.id}
                    aria-controls={`panel-${t.id}`}
                    onClick={() => setTab(t.id)}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                      tab === t.id
                        ? "bg-white text-signal-dark shadow-sm"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="min-w-0 p-4 sm:p-5">
                <div {...panel("general")} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="price">
                        Price buyers pay (USD)
                      </label>
                      <input
                        id="price"
                        name="price"
                        type="number"
                        min={0.01}
                        step="0.01"
                        defaultValue={defaults.price}
                        className="input"
                        required
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="originalPrice">
                        Regular price (USD, optional)
                      </label>
                      <input
                        id="originalPrice"
                        name="originalPrice"
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={defaults.originalPrice ?? 0}
                        className="input"
                      />
                      <p className="mt-1 text-xs text-muted">
                        Shown crossed out when higher than the sale price. Use 0 to hide it.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                    <div>
                      <label className="label" htmlFor="condition">
                        Condition
                      </label>
                      <Select
                        id="condition"
                        name="condition"
                        className="input"
                        required
                        defaultValue={defaults.condition ?? "CUSTOMER_RETURN"}
                      >
                        {Object.entries(CONDITIONS).map(([k, c]) => (
                          <option key={k} value={k}>
                            {c.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="label" htmlFor="lotSize">
                        Lot size
                      </label>
                      <Select
                        id="lotSize"
                        name="lotSize"
                        className="input"
                        defaultValue={defaults.lotSize ?? "PALLET"}
                      >
                        {Object.entries(LOT_SIZES).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div>
                    <label className="label" htmlFor="brand">
                      Brand
                    </label>
                    <input
                      id="brand"
                      name="brand"
                      list="lot-brands"
                      className="input"
                      defaultValue={defaults.brand ?? ""}
                      maxLength={60}
                      placeholder="Main brand, or leave empty for mixed brands"
                    />
                    <datalist id="lot-brands">
                      {brands.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                    <p className="mt-1 text-xs text-muted">
                      Buyers can filter by brand. Pick an existing spelling so the filter
                      doesn&apos;t split.
                    </p>
                  </div>
                </div>
                <div {...panel("inventory")} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="available">
                        Quantity in stock
                      </label>
                      <input
                        id="available"
                        name="available"
                        type="number"
                        min={editing ? 0 : 1}
                        max={100}
                        defaultValue={defaults.available ?? 1}
                        className="input"
                        required
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted">
                    How many identical lots you have. At 0 the product shows as sold out.
                  </p>
                </div>
                <div {...panel("shipping")}>
                  <div className="mb-4">
                    <label className="label" htmlFor="shipsFrom">
                      FOB / ships from address
                    </label>
                    <input
                      id="shipsFrom"
                      name="shipsFrom"
                      defaultValue={
                        defaults.shipsFrom ?? "1150 Corrugated Way, Columbus, OH 43201, USA"
                      }
                      className="input"
                      required
                      maxLength={300}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="label" htmlFor="palletCount">
                        Pallets
                      </label>
                      <input
                        id="palletCount"
                        name="palletCount"
                        type="number"
                        min={0}
                        max={26}
                        defaultValue={defaults.palletCount ?? 1}
                        className="input"
                        required
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="weightLbs">
                        Weight (lbs)
                      </label>
                      <input
                        id="weightLbs"
                        name="weightLbs"
                        type="number"
                        min={0}
                        defaultValue={defaults.weightLbs ?? 0}
                        className="input"
                        required
                      />
                    </div>
                  </div>
                </div>
                <div {...panel("manifest")}>
                  <p className="mb-2 text-xs text-muted">
                    Items on the lot. Retail value and unit count are calculated from it.
                  </p>
                  <label className="sr-only" htmlFor="manifest">
                    Manifest
                  </label>
                  <textarea
                    id="manifest"
                    name="manifest"
                    rows={10}
                    defaultValue={defaults.manifest}
                    className="input resize-y font-mono text-xs"
                    placeholder={
                      "Air fryer 5qt, 24, 89.99, SKU-001\nStand blender, 18, 69\nElectric kettle, 40, 34.50"
                    }
                  />
                  <p className="mt-1 text-xs text-muted">
                    One line per item: <code>name, quantity, unit MSRP[, SKU]</code>. Paste rows
                    from a spreadsheet saved as CSV.
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Publish">
            <p className="text-sm text-muted">
              {editing
                ? "Changes go live as soon as you save. Use Move to draft at the top to hide it."
                : "The product goes on sale as soon as you publish it."}
            </p>
            <button type="submit" className="btn-primary mt-4 w-full py-2.5">
              {submitLabel}
            </button>
          </Card>

          <Card title="Product categories">
            <div className="space-y-4">
              <div>
                <label
                  className="label flex items-center justify-between gap-2"
                  htmlFor="categoryId"
                >
                  Category{" "}
                  <Link
                    href="/dashboard/categories"
                    className="text-[11px] font-semibold normal-case tracking-normal text-signal-dark hover:underline"
                  >
                    Manage
                  </Link>
                </label>
                <Select
                  id="categoryId"
                  name="categoryId"
                  className="input"
                  required
                  value={catId}
                  onChange={(e) => setCatId(e.target.value)}
                >
                  <option value="" disabled>
                    Choose…
                  </option>
                  {grouped.map((g) => (
                    <optgroup key={g.group} label={g.group}>
                      {g.items.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </div>
              <div>
                <label className="label" htmlFor="subcategoryId">
                  Subcategory
                </label>
                <Select
                  id="subcategoryId"
                  name="subcategoryId"
                  className="input"
                  defaultValue={defaults.subcategoryId ?? ""}
                  key={catId}
                >
                  <option value="">None</option>
                  {subs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </Card>

          <Card
            title="Product images"
            description="The first photo is the main image. Without photos, a labelled stock photo is shown."
          >
            <PhotoPicker
              existing={defaults.images}
              max={Math.max(10, defaults.images?.length ?? 0)}
            />
          </Card>
        </div>
      </div>

      <SaveBar saveLabel={submitLabel} alwaysVisible={!editing} message={state?.error} />
    </form>
  );
}
