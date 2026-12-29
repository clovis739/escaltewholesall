"use client";

/**
 * @file Provides the translated text interface used for translated text. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { useT } from "@/i18n/client";

/**
 * Render static interface copy through the same locale dictionary during SSR and hydration.
 */
export function TranslatedText({ text }: { text: string }) {
  const t = useT();
  return `${/^\s/.test(text) ? " " : ""}${t(text.trim())}${/\s$/.test(text) ? " " : ""}`;
}
