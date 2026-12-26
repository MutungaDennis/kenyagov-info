import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { purgeDocumentCache } from "@/lib/cloudflare-purge";

export function refreshHansard() {
  revalidatePath("/government/legislature", "layout");
  revalidatePath("/open-data", "layout");
  revalidatePath("/sitemap.xml");
}

export function refreshServices(slug?: string) {
  revalidatePath("/services", "layout");
  revalidatePath("/services/[slug]", "page");
  if (slug) revalidatePath(`/services/${encodeURIComponent(slug)}`);
  revalidatePath("/sitemap.xml");
}

export async function refreshDocuments(options: {
  slug?: string | null;
  previousSlug?: string | null;
} = {}) {
  revalidateTag("documents", { expire: 0 });
  revalidateTag("document-search", { expire: 0 });
  revalidateTag("search", { expire: 0 });

  for (const rawSlug of [options.slug, options.previousSlug]) {
    const slug = rawSlug?.trim();
    if (!slug) continue;
    revalidateTag(`document-${slug}`, { expire: 0 });
    revalidatePath(`/documents/${encodeURIComponent(slug)}`);
  }

  revalidatePath("/documents");
  revalidatePath("/search");
  revalidatePath("/sitemap.xml");

  return purgeDocumentCache({
    slug: options.slug,
    previousSlug: options.previousSlug,
  });
}
