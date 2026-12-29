"use client";

/**
 * @file Provides the recovery screen for global error when a page cannot finish rendering. The
 * visitor can see a useful message and use the available retry or navigation controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import { I18nProvider } from "@/i18n/client";
// Last-resort boundary: replaces the root layout, so it must render its own <html> and styles.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-US">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          background: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <I18nProvider locale="en" dict={null}>
          <main
            style={{
              minHeight: "100vh",
              display: "grid",
              placeItems: "center",
              padding: 24,
              textAlign: "center",
            }}
          >
            <div style={{ maxWidth: 480 }}>
              <p
                style={{
                  fontWeight: 700,
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                  color: "#b3371f",
                  fontSize: 13,
                }}
              >
                <TranslatedText text={"Error 500"} />
              </p>
              <h1 style={{ fontSize: "clamp(24px, 7vw, 32px)", margin: "8px 0" }}>
                <TranslatedText text={"We're having trouble loading the site"} />
              </h1>
              <p style={{ color: "#6a6454" }}>
                <TranslatedText
                  text={
                    "A critical error stopped the site from loading. Please try again. If you were placing an order, check Orders afterwards."
                  }
                />
              </p>
              {error.digest && (
                <p style={{ fontFamily: "monospace", fontSize: 12, color: "#6a6454" }}>
                  <TranslatedText text={"Reference: "} />
                  {error.digest}
                </p>
              )}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 12,
                  justifyContent: "center",
                  marginTop: 24,
                }}
              >
                <button
                  onClick={() => reset()}
                  style={{
                    background: "#0077cc",
                    color: "#fff",
                    border: 0,
                    borderRadius: 999,
                    padding: "10px 20px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <TranslatedText text={"Try again"} />
                </button>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a
                  href="/"
                  style={{
                    background: "#f8fafc",
                    borderRadius: 999,
                    padding: "10px 20px",
                    fontWeight: 600,
                    color: "#0f172a",
                    textDecoration: "none",
                  }}
                >
                  <TranslatedText text={"Homepage"} />
                </a>
              </div>
            </div>
          </main>
        </I18nProvider>
      </body>
    </html>
  );
}
