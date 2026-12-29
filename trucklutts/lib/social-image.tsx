/**
 * @file Shared helpers for social image. Pages and server operations reuse this module to keep the
 * corresponding behavior in one place.
 */

import { ImageResponse } from "next/og";
import art from "@/content/brand-art.json";

export const SOCIAL_SIZE = { width: 1200, height: 630 };
/**
 * Applies the create social image operation for social image.
 */
export function createSocialImage({
  title,
  description,
  label = "Wholesale inventory",
  price,
  locale = "en",
}: {
  title: string;
  description: string;
  label?: string;
  price?: string;
  locale?: "en" | "es";
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#0f172a",
        color: "white",
        padding: "54px 64px",
        borderBottom: "14px solid #94dfff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <svg width="64" height="64" viewBox={art.viewBox}>
          <rect x="1" y="1" width="78" height="78" rx="23" fill="#e0f2fe" />
          <path d={art.steps} fill="#0f172a" />
          <path d={art.arrow} fill="#0ea5e9" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>Escalate</div>
          <div style={{ display: "flex", fontSize: 14, letterSpacing: 5, color: "#94dfff" }}>
            WHOLESALE
          </div>
        </div>
        <div style={{ display: "flex", marginLeft: "auto", color: "#94dfff", fontSize: 19 }}>
          {label}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 70 ? 49 : 60,
            lineHeight: 1.08,
            fontWeight: 700,
            maxWidth: 1050,
          }}
        >
          {title.slice(0, 115)}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 24,
            lineHeight: 1.4,
            color: "#dbe5ef",
            maxWidth: 1000,
          }}
        >
          {description.slice(0, 190)}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          color: "#94dfff",
          fontSize: 21,
        }}
      >
        <span>
          {locale === "es"
            ? "Camiones · Tarimas · Mayoreo para México"
            : "Truckloads · Pallets · Wholesale inventory"}
        </span>
        {price && <span style={{ fontSize: 24, fontWeight: 700 }}>{price}</span>}
      </div>
    </div>,
    SOCIAL_SIZE,
  );
}
