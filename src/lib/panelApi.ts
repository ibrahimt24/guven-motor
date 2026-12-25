/** /panel istemci yardımcıları: tüm işlemler PIN çerezli API route'larından geçer. */
export async function panel<T = unknown>(action: string, payload: Record<string, unknown> = {}): Promise<{ data: T | null; error: string | null }> {
  try {
    const r = await fetch("/api/panel/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });
    const j = await r.json();
    if (!r.ok) return { data: null, error: j.error ?? "Hata" };
    return { data: j.data as T, error: null };
  } catch {
    return { data: null, error: "Bağlantı hatası" };
  }
}

/** Görseli yüklemeden önce küçültür (mobil fotoğraflar için). */
export async function compressImage(file: File, max = 1600): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.82));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

const PRODUCT_MAX_BYTES = 250 * 1024; // 250 KB
const PRODUCT_MAX_SIDE = 1080;

/**
 * Ürün fotoğraflarını sunucuya göndermeden önce tarayıcıda sıkıştırır:
 * - En uzun kenar max 1080px
 * - Format: image/webp (desteklenmezse image/jpeg)
 * - Kalite: 0.75; 250 KB üstündeyse 0.65 ve 0.55 dener.
 * Orijinal büyük dosya asla sunucuya gönderilmez.
 */
export async function compressProductImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Lütfen geçerli bir görsel dosyası seçin.");
  }

  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, PRODUCT_MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Görsel sıkıştırma başlatılamadı.");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);

  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality));

  // WebP desteği kontrolü
  let mime: "image/webp" | "image/jpeg" = "image/webp";
  let blob = await toBlob("image/webp", 0.75);
  if (!blob || blob.type !== "image/webp") {
    mime = "image/jpeg";
    blob = await toBlob("image/jpeg", 0.75);
  }

  if (blob && blob.size > PRODUCT_MAX_BYTES) {
    for (const q of [0.65, 0.55]) {
      const next = await toBlob(mime, q);
      if (next) {
        blob = next;
        if (blob.size <= PRODUCT_MAX_BYTES) break;
      }
    }
  }

  if (!blob) throw new Error("Görsel sıkıştırılamadı.");
  const ext = mime === "image/webp" ? "webp" : "jpg";
  const baseName = file.name.replace(/\.[^.]+$/, "") || "urun";
  return new File([blob], `${baseName}.${ext}`, { type: mime });
}
