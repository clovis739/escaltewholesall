import { receiptAddress } from "@/lib/guest";
/**
 * @file Administration page for /dashboard/orders. It brings together the data and screen sections
 * used at this address; shared components handle the individual controls.
 */

import { pageCount, pageParam } from "@/lib/pagination";
import { Pager as Pagination } from "@/components/ui/Pager";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Download, ShoppingBag } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { db } from "@/lib/db";
import { money } from "@/lib/format";
import {
  DELIVERY_LABEL,
  ORDER_SORTS,
  ORDER_STATUSES,
  PAYMENT_LABEL,
  paymentLabel,
  isPaid,
  orderWhere,
  parseOrderFilters,
  parsePage,
  parseSort,
  qs,
} from "@/lib/commerce";
import { PageHeader } from "@/components/admin/PageHeader";
import { Card } from "@/components/admin/Card";
import { Toolbar } from "@/components/admin/Toolbar";
import { Tabs } from "@/components/admin/Tabs";
import { DataTable } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/admin/Badge";
import {
  OrderStatusPill,
  adminOrderStatus,
  orderStatusClass,
} from "@/components/admin/OrderStatus";
import { CountryFlag } from "@/components/CountryFlag";
import { findCountry } from "@/lib/countries";
import { OrdersBulkBar } from "./OrdersBulkBar";
import { OrderPreview } from "./OrderPreview";
import { FilterButtons, SortHeader } from "@/components/admin/ListControls";
import { Select } from "@/components/ui/Select";

export const metadata = { title: "Orders" };

const PER_PAGE = 25;
const BASE = "/dashboard/orders";
const BULK_FORM = "orders-bulk-form"; // keep in sync with OrdersBulkBar

/** WooCommerce-style date: "12 mins ago" / "3 hours ago" today, then the date. */
function orderDate(d: Date, now: number) {
  const mins = Math.floor((now - d.getTime()) / 60000);
  if (mins >= 0 && mins < 60) return mins <= 1 ? "Just now" : `${mins} mins ago`;
  if (mins >= 0 && mins < 24 * 60) {
    const h = Math.floor(mins / 60);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
type SP = Record<string, string | undefined>;

/**
 * Builds the orders page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  await requireStaff("orders", BASE);
  // Filter options: built-ins, every method configured in Admin → Checkout, and any code already used on an order.
  const [checkoutCfg, usedPay] = await Promise.all([
    getSetting("checkout"),
    db.order.findMany({ distinct: ["paymentMethod"], select: { paymentMethod: true } }),
  ]);
  const payOptions = [
    ...new Set([
      ...Object.keys(PAYMENT_LABEL),
      ...checkoutCfg.paymentMethods.map((m) => m.id),
      ...usedPay.map((o) => o.paymentMethod),
    ]),
  ];
  // Names the owner gave each method in Admin → Checkout (e.g. "Mexico CLABE (SPEI)").
  const payName = (id: string) =>
    checkoutCfg.paymentMethods.find((m) => m.id === id)?.name || paymentLabel(id);
  const f = parseOrderFilters(sp);
  const { sort, dir } = parseSort(
    sp.sort,
    sp.dir,
    Object.keys(ORDER_SORTS) as (keyof typeof ORDER_SORTS)[],
    "created",
  );

  const where = orderWhere(f);
  // eslint-disable-next-line react-hooks/purity -- request time for "x mins ago" labels
  const now = Date.now();

  const total = await db.order.count({ where });
  const page = pageParam(parsePage(sp.page), pageCount(total, PER_PAGE));
  const [orders, counts] = await Promise.all([
    db.order.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, businessName: true, phone: true } },
        items: { select: { title: true, quantity: true, priceCents: true } },
      },
      orderBy: [
        { [ORDER_SORTS[sort]]: dir } as Prisma.OrderOrderByWithRelationInput,
        { createdAt: "desc" },
      ],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.order.groupBy({
      by: ["status"],
      where: orderWhere({ ...f, status: "" }),
      _count: { _all: true },
    }),
  ]);
  /**
   * Provides the count step used by customer orders.
   */
  const count = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const allCount = counts.reduce((a, c) => a + c._count._all, 0);

  // Params that survive sorting / paging (everything but sort, dir, page).
  const filterParams = {
    q: f.q,
    status: f.status,
    pay: f.pay,
    delivery: f.delivery,
    from: f.from,
    to: f.to,
  };
  const sortParams = { ...filterParams, sort, dir };
  /**
   * Provides the tab href step used by customer orders.
   */
  const tabHref = (status: string) =>
    `${BASE}${qs({ ...filterParams, status, sort: sp.sort, dir: sp.dir })}`;
  const filtersActive = !!(f.q || f.pay || f.delivery || f.from || f.to);
  /**
   * Provides the sh step used by customer orders.
   */
  const sh = (field: string, label: string) => (
    <SortHeader base={BASE} params={filterParams} field={field} sort={sort} dir={dir}>
      {label}
    </SortHeader>
  );

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every order placed on the site. Tick orders to change several at once, or click the eye for a quick look."
        actions={
          <a href={`${BASE}/export${qs(filterParams)}`} className="btn-ghost" download>
            <Download aria-hidden className="h-4 w-4" /> Export CSV
          </a>
        }
      />

      <Tabs
        className="mb-4"
        label="Order status"
        current={f.status || "ALL"}
        items={[
          { value: "ALL", label: "All", href: tabHref(""), count: allCount },
          {
            value: "OPEN",
            label: "Needs action",
            href: tabHref("OPEN"),
            count: count("PENDING") + count("CONFIRMED"),
          },
          ...ORDER_STATUSES.map((s) => ({
            value: s,
            label: adminOrderStatus(s),
            href: tabHref(s),
            count: count(s),
          })),
        ]}
      />

      <Toolbar
        q={f.q}
        placeholder="Order #, buyer, email or lot…"
        keep={{ status: f.status, sort: sp.sort, dir: sp.dir }}
        end={`${total.toLocaleString()} order${total === 1 ? "" : "s"}`}
      >
        <div className="w-40">
          <Select
            name="pay"
            form="toolbar-form"
            defaultValue={f.pay}
            aria-label="Payment method"
            className="input py-2"
          >
            <option value="">Any payment</option>
            {payOptions.map((k) => (
              <option key={k} value={k}>
                {payName(k)}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-40">
          <Select
            name="delivery"
            form="toolbar-form"
            defaultValue={f.delivery}
            aria-label="Delivery method"
            className="input py-2"
          >
            <option value="">Any delivery</option>
            {Object.entries(DELIVERY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          From{" "}
          <input
            type="date"
            name="from"
            form="toolbar-form"
            defaultValue={f.from}
            className="input w-auto py-1.5"
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          To{" "}
          <input
            type="date"
            name="to"
            form="toolbar-form"
            defaultValue={f.to}
            className="input w-auto py-1.5"
          />
        </label>
        <FilterButtons clearHref={`${BASE}${qs({ status: f.status })}`} active={filtersActive} />
      </Toolbar>

      <Card padded={false}>
        {orders.length > 0 && (
          <OrdersBulkBar
            back={`${BASE}${qs({ ...sortParams, page: page > 1 ? String(page) : undefined })}`}
          />
        )}
        <DataTable
          rows={orders}
          rowKey={(o) => o.id}
          caption="Orders"
          minWidth={900}
          columns={[
            {
              key: "number",
              header: sh("number", "Order"),
              cell: (o) => (
                <div className="flex min-w-0 items-center gap-3 text-left">
                  <input
                    type="checkbox"
                    name="ids"
                    value={o.id}
                    form={BULK_FORM}
                    aria-label={`Select order ${o.number}`}
                    className="h-4 w-4 shrink-0 accent-signal"
                  />
                  <div className="min-w-0">
                    <Link
                      href={`${BASE}/${o.id}`}
                      className="block truncate font-semibold text-signal-dark hover:underline"
                    >
                      #{o.number} {o.shipName || o.user.name}
                    </Link>
                    <span className="block truncate text-xs text-muted">
                      {o.user.businessName ? `${o.user.businessName} · ` : ""}
                      {receiptAddress(o.user.email)}
                    </span>
                  </div>
                  <OrderPreview
                    o={{
                      id: o.id,
                      number: o.number,
                      status: o.status,
                      statusLabel: adminOrderStatus(o.status),
                      statusClass: orderStatusClass(o.status),
                      buyer: o.user.businessName ?? o.user.name,
                      email: receiptAddress(o.user.email),
                      phone: o.user.phone,
                      address: [
                        o.shipName,
                        o.shipAddress,
                        [o.shipCity, [o.shipRegion, o.shipPostal].filter(Boolean).join(" ")]
                          .filter(Boolean)
                          .join(", "),
                        o.shipCountry,
                      ]
                        .filter((l) => l && l.trim())
                        .join("\n"),
                      delivery: DELIVERY_LABEL[o.deliveryMethod] ?? o.deliveryMethod,
                      payment: payName(o.paymentMethod),
                      paid: isPaid(o)
                        ? "Paid"
                        : o.amountPaidCents > 0
                          ? `Partly paid (${money(o.amountPaidCents)})`
                          : "Not paid",
                      note: o.notes,
                      items: o.items.map((i) => ({
                        title: i.title,
                        quantity: i.quantity,
                        total: money(i.priceCents * i.quantity),
                      })),
                      subtotal: money(o.subtotalCents),
                      discount: o.discountCents ? money(o.discountCents) : null,
                      shipping:
                        o.deliveryMethod === "PICKUP"
                          ? "Pickup"
                          : o.shippingCents
                            ? money(o.shippingCents)
                            : "Free",
                      total: money(o.totalCents),
                    }}
                  />
                </div>
              ),
            },
            {
              key: "created",
              header: sh("created", "Date"),
              cell: (o) => (
                <span
                  className="whitespace-nowrap text-xs"
                  title={o.createdAt.toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                >
                  {orderDate(o.createdAt, now)}
                </span>
              ),
            },
            {
              key: "status",
              header: sh("status", "Status"),
              cell: (o) => <OrderStatusPill status={o.status} />,
            },
            {
              key: "ship",
              header: "Ship to",
              hideOnMobile: true,
              cell: (o) => {
                const c = findCountry(o.shipCountry);
                return (
                  <span className="flex min-w-0 max-w-[14rem] items-center gap-1.5 text-xs">
                    {c && <CountryFlag code={c.code} />}
                    <span className="truncate">
                      {o.deliveryMethod === "PICKUP"
                        ? "Pickup at warehouse"
                        : [o.shipCity, o.shipCountry].filter(Boolean).join(", ") || "—"}
                    </span>
                  </span>
                );
              },
            },
            {
              key: "payment",
              header: "Payment",
              cell: (o) => (
                <span className="inline-flex flex-wrap items-center gap-1 text-xs">
                  {payName(o.paymentMethod)}
                  {isPaid(o) ? (
                    <Badge tone="moss">Paid</Badge>
                  ) : o.status !== "CANCELLED" && o.amountPaidCents > 0 ? (
                    <Badge tone="signal">Partial</Badge>
                  ) : o.status !== "CANCELLED" ? (
                    <Badge tone="amber">Unpaid</Badge>
                  ) : null}
                </span>
              ),
            },
            {
              key: "total",
              header: sh("total", "Total"),
              align: "right",
              cell: (o) => (
                <span className="font-semibold tabular-nums">{money(o.totalCents)}</span>
              ),
            },
          ]}
          empty={
            <EmptyState
              icon={ShoppingBag}
              compact
              title={filtersActive || f.status ? "No orders match" : "No orders yet"}
              description={
                filtersActive || f.status
                  ? "Try a different status or clear the filters."
                  : "Orders appear here as soon as buyers check out."
              }
              action={
                filtersActive || f.status ? (
                  <Link href={BASE} className="btn-ghost">
                    Clear filters
                  </Link>
                ) : undefined
              }
            />
          }
        />
        <Pagination base={BASE} params={sortParams} page={page} perPage={PER_PAGE} total={total} />
      </Card>
    </>
  );
}
