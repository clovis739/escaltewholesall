/** Explain unavailable account/order features without collecting personal information. */
import Link from "next/link";
import { getI18n } from "@/i18n/server";

export const metadata = { title: "Catalogue preview", robots: { index: false, follow: false } };

/** The regular storefront frame is preserved while purchase and staff operations are paused. */
export default async function PreviewPage() {
  const { t, lh } = await getI18n();
  return (
    <div className="container-pp max-w-3xl py-16">
      <p className="label">{t("Catalogue preview")}</p>
      <h1 className="font-display text-3xl font-bold">
        {t("This feature is temporarily unavailable")}
      </h1>
      <p className="mt-4 leading-relaxed text-muted">
        {t(
          "You can browse products and send a WhatsApp inquiry. Contact our team for delivery and collection information. No order or payment has been recorded.",
        )}
      </p>
      <Link href={lh("/lots")} className="btn-primary mt-6">
        {t("Browse lots")}
      </Link>
    </div>
  );
}
