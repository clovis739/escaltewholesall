/**
 * @file Administration page for /dashboard/lots/[id]/images. It brings together the data and
 * screen sections used at this address; shared components handle the individual controls.
 */

import { notFound, redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { editableLotImages } from "@/lib/gallery-settings";
import { revalidatePath } from "@/lib/public-cache";
import { PageHeader } from "@/components/admin/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { ZoomableProductImage } from "@/components/lot/ZoomableProductImage";

/**
 * Saves descriptions for the selected store-owned lot's current gallery images. Each override is
 * keyed by the image URL, and public product reads are refreshed after the save.
 */
async function save(form: FormData) {
  "use server";
  const id = String(form.get("lotId") ?? "");
  const { seller, user } = await requireStaff("lots", `/dashboard/lots/${id}/images`);
  const lot = await db.lot.findFirst({ where: { id, sellerId: seller.id } });
  if (!lot) notFound();
  const images = await editableLotImages(lot);
  const value = JSON.stringify(
    Object.fromEntries(
      images.map((image, index) => [
        image.sourceSrc ?? image.src,
        {
          alt: String(form.get(`alt-${index}`) ?? "")
            .trim()
            .slice(0, 300),
          caption: String(form.get(`caption-${index}`) ?? "")
            .trim()
            .slice(0, 2000),
        },
      ]),
    ),
  );
  await db.siteSetting.upsert({
    where: { key: `gallery.${id}` },
    create: { key: `gallery.${id}`, value, updatedById: user.id },
    update: { value, updatedById: user.id },
  });
  revalidatePath(`/lots/${lot.slug}`);
  redirect(`/dashboard/lots/${id}/images?saved=1`);
}
/**
 * Builds the gallery editor page from its current inputs and shared components. The returned
 * screen is displayed at this file's route.
 */
export default async function GalleryEditor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { seller } = await requireStaff("lots", `/dashboard/lots/${id}/images`);
  const lot = await db.lot.findFirst({ where: { id, sellerId: seller.id } });
  if (!lot) notFound();
  const images = await editableLotImages(lot);
  return (
    <>
      <PageHeader
        title="Image descriptions"
        description={lot.title}
        back={{ href: `/dashboard/lots/${id}`, label: "Edit lot" }}
      />
      {(await searchParams).saved && (
        <p role="status" className="mb-4 rounded-xl bg-sand p-4">
          Image descriptions saved.
        </p>
      )}
      <form action={save} className="space-y-6">
        <input type="hidden" name="lotId" value={id} />
        {images.map((image, index) => (
          <section key={image.src} className="card space-y-4 p-4">
            <h2 className="font-semibold">Photo {index + 1}</h2>
            <ZoomableProductImage image={image} />
            <div>
              <label htmlFor={`alt-${index}`} className="label">
                Image alt text
              </label>
              <input
                id={`alt-${index}`}
                name={`alt-${index}`}
                defaultValue={image.alt}
                maxLength={300}
                className="input"
              />
            </div>
            <div>
              <label htmlFor={`caption-${index}`} className="label">
                Image description
              </label>
              <textarea
                id={`caption-${index}`}
                name={`caption-${index}`}
                defaultValue={image.caption}
                maxLength={2000}
                rows={3}
                className="input"
              />
            </div>
          </section>
        ))}
        <SubmitButton className="btn-primary">Save image descriptions</SubmitButton>
      </form>
    </>
  );
}
