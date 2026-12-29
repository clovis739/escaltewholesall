"use client";

/**
 * @file Lets a buyer review contact and delivery details before opening WhatsApp. Only the
 * approved contact and product fields enter the prepared message; the buyer still presses Send
 * inside WhatsApp.
 */

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { PurchaseNotice } from "@/components/checkout/PurchaseNotice";
import {
  whatsappCustomerFromForm,
  whatsappOrderMessage,
  whatsappOrderUrl,
  type WhatsAppCustomer,
  type WhatsAppOrderItem,
} from "@/lib/whatsapp-order";

/**
 * Opens the buyer-details review dialog and prepares the WhatsApp handoff. It reads current
 * checkout entries when available and sends only the explicit contact and product fields when the
 * buyer continues.
 */
export function WhatsAppPurchaseButton({
  number,
  business,
  base,
  items,
  customer,
  orderNumber,
  discountCents = 0,
  formId,
  compact = false,
  label,
}: {
  number: string;
  business: string;
  base: string;
  items: WhatsAppOrderItem[];
  customer: WhatsAppCustomer;
  orderNumber?: string;
  discountCents?: number;
  formId?: string;
  compact?: boolean;
  label: string;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<WhatsAppCustomer | null>(null);
  const [openError, setOpenError] = useState(false);

  useEffect(() => {
    if (!draft || !dialog.current) return;
    if (!dialog.current.open) dialog.current.showModal();
    dialog.current.querySelector<HTMLInputElement>("input")?.focus();
  }, [draft]);

  /**
   * Starts a fresh review with current checkout entries instead of an old saved address. Buttons
   * outside checkout find its form by ID; product-card buttons also work without a form.
   */
  const begin = () => {
    const form = formId ? document.getElementById(formId) : trigger.current?.closest("form");
    setDraft(
      whatsappCustomerFromForm(
        customer,
        form instanceof HTMLFormElement ? new FormData(form) : undefined,
      ),
    );
    setOpenError(false);
  };
  /**
   * Closes the review and returns keyboard focus to the purchase button. Clearing the draft
   * prevents previous contact edits from entering the next request.
   */
  const close = () => {
    dialog.current?.close();
    setDraft(null);
    trigger.current?.focus();
  };
  /**
   * Reads the approved contact fields and opens the prepared admin chat. Checkout is not submitted
   * and the message is not sent until the buyer sends it in WhatsApp.
   */
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    /**
     * Reads one named field as trimmed text and limits how much is copied into chat.
     */
    const field = (key: string) =>
      String(data.get(key) ?? "")
        .trim()
        .slice(0, 1000);
    // Only the explicit contact/request fields below can enter the outbound message.
    const details: WhatsAppCustomer = {
      ...draft,
      name: field("name"),
      phone: field("phone"),
      email: field("email"),
      businessName: field("businessName"),
      receivingName: field("receivingName"),
      address: field("address"),
      notes: field("notes"),
    };
    const message = whatsappOrderMessage({
      business,
      items,
      base,
      orderNumber,
      locale,
      customer: details,
      discountCents,
    });
    const href = whatsappOrderUrl(number, message);
    if (href) window.open(href, "_blank", "noopener,noreferrer");
    setOpenError(true);
  };
  const fields: {
    key: keyof WhatsAppCustomer;
    label: string;
    type?: string;
    required?: boolean;
    autoComplete?: string;
  }[] = [
    { key: "name", label: "Your name", required: true, autoComplete: "name" },
    { key: "phone", label: "Phone", type: "tel", required: true, autoComplete: "tel" },
    { key: "email", label: "Email", type: "email", autoComplete: "email" },
    { key: "businessName", label: "Business name", autoComplete: "organization" },
    { key: "receivingName", label: "Receiving name" },
  ];

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={begin}
        aria-label={
          compact ? t("Buy {title} on WhatsApp", { title: items[0]?.title ?? "" }) : t(label)
        }
        aria-haspopup="dialog"
        className={`inline-flex min-h-12 w-full items-center justify-center gap-2 border border-signal-dark bg-signal-dark px-4 py-3 text-sm font-semibold text-white hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${compact ? "rounded-xl" : "rounded-full"}`}
      >
        <MessageCircle aria-hidden className="h-4 w-4" />
        {t(label)}
      </button>
      {draft &&
        createPortal(
          <dialog
            ref={dialog}
            data-lenis-prevent
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-description`}
            onClose={() => {
              setDraft(null);
              trigger.current?.focus();
            }}
            className="fixed inset-0 m-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-ink/50"
            style={{
              width: "calc(100vw - 2rem)",
              maxWidth: "34rem",
              maxHeight: "calc(100dvh - 2rem)",
              overflowY: "auto",
              overscrollBehavior: "contain",
              touchAction: "pan-y",
            }}
          >
            <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 id={`${id}-title`} className="font-display text-xl font-bold">
                  {t("Complete your WhatsApp request")}
                </h2>
                <button
                  type="button"
                  onClick={close}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-sand"
                  aria-label={t("Close")}
                >
                  <X aria-hidden className="h-5 w-5" />
                </button>
              </div>
              <p id={`${id}-description`} className="text-sm leading-relaxed text-muted">
                {t(
                  "Review your contact and delivery details. These details and your selected products will be included in the message to our team.",
                )}
              </p>
              <div className="rounded-xl bg-sand p-3 text-sm">
                <p className="font-semibold">{t("Requested products")}</p>
                {items.map((item) => (
                  <p key={item.slug} className="mt-1">
                    {item.quantity} × {item.title}
                  </p>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((field) => (
                  <div
                    key={field.key}
                    className={field.key === "receivingName" ? "sm:col-span-2" : ""}
                  >
                    <label className="label" htmlFor={`${id}-${field.key}`}>
                      {t(field.label)}
                      {field.required ? " *" : ""}
                    </label>
                    <input
                      id={`${id}-${field.key}`}
                      name={field.key}
                      type={field.type ?? "text"}
                      autoComplete={field.autoComplete}
                      required={field.required}
                      maxLength={200}
                      defaultValue={String(draft[field.key] ?? "")}
                      className="input"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="label" htmlFor={`${id}-address`}>
                  {t("Delivery address")}
                </label>
                <textarea
                  id={`${id}-address`}
                  name="address"
                  rows={2}
                  maxLength={1000}
                  defaultValue={draft.address ?? ""}
                  className="input"
                />
              </div>
              <div>
                <label className="label" htmlFor={`${id}-notes`}>
                  {t("Notes")}
                </label>
                <textarea
                  id={`${id}-notes`}
                  name="notes"
                  rows={2}
                  maxLength={1000}
                  defaultValue={draft.notes ?? ""}
                  className="input"
                />
              </div>
              <p className="text-xs leading-relaxed text-muted">
                {t(
                  "WhatsApp will open the admin chat. Review the prepared message and press Send. No payment is collected here.",
                )}
              </p>
              {openError && (
                <p role="status" className="text-xs text-muted">
                  {t("If WhatsApp did not open, allow pop-ups for this site and try again.")}
                </p>
              )}
              <PurchaseNotice payments={false} />
              <button type="submit" className="btn-primary min-h-12 w-full">
                <MessageCircle aria-hidden className="h-4 w-4" />
                {t("Continue to WhatsApp")}
              </button>
            </form>
          </dialog>,
          document.body,
        )}
    </>
  );
}
