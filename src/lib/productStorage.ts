import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const PRODUCT_BUCKET = "product-images";

/** Public product-images URL'sinden bucket içi dosya yolunu çıkarır. */
export function extractProductImagePath(urlOrPath: string): string | null {
  const s = (urlOrPath ?? "").trim();
  if (!s) return null;

  const marker = `/storage/v1/object/public/${PRODUCT_BUCKET}/`;
  const idx = s.indexOf(marker);
  if (idx !== -1) {
    return decodeURIComponent(s.slice(idx + marker.length).split("?")[0]);
  }
  if (!s.startsWith("http://") && !s.startsWith("https://") && !s.includes("..")) {
    return s.replace(/^\/+/, "");
  }
  return null;
}

/** Verilen URL/path listesindeki dosyaları `product-images` bucket'ından siler. */
export async function removeProductImages(urls: string[]) {
  const paths = urls
    .map(extractProductImagePath)
    .filter((p): p is string => Boolean(p));
  if (!paths.length) return;
  await supabaseAdmin.storage.from(PRODUCT_BUCKET).remove(paths);
}
