"use client";

/**
 * @file Provides the copy link interface used for copy link. Parent pages pass in the information
 * to display; this file groups the related presentation and interaction code.
 */

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useI18n } from "@/i18n/client";

/**
 * Builds the copy link part of the copy link interface. The caller supplies its current data and
 * options; this function returns the content and controls displayed for that section.
 */
export function CopyLink() {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          /* clipboard blocked — ignore */
        }
      }}
    >
      {done ? (
        <>
          <Check aria-hidden className="h-4 w-4" /> {t("Link copied")}
        </>
      ) : (
        <>
          <Share2 aria-hidden className="h-4 w-4" /> {t("Share")}
        </>
      )}
    </button>
  );
}
