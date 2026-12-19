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
