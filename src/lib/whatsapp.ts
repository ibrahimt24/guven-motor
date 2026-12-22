/**
 * Türkiye telefon numaralarını (05xx..., 5xx..., 905xx...) temizleyip
 * `905xxxxxxxxx` formatına çevirir.
 */
export function normalizeWhatsappNumber(phone: string): string {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (digits.startsWith("0")) {
    digits = `90${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith("5")) {
    digits = `90${digits}`;
  }
  return digits;
}

export interface FaultWhatsappParams {
  shopWhatsapp: string;
  customerName?: string | null;
  plate?: string | null;
  brandModel?: string | null;
  lastKm?: number | null;
  description?: string | null;
  imageUrl?: string | string[] | null;
}

/**
 * Müşteri, motor, arıza açıklaması ve varsa yüklenen fotoğraf URL'si ile
 * `https://wa.me/{numara}?text=...` linki üretir.
 */
export function buildFaultWhatsappUrl({
  shopWhatsapp,
  customerName,
  plate,
  brandModel,
  lastKm,
  description,
  imageUrl,
}: FaultWhatsappParams): string {
  const number = normalizeWhatsappNumber(shopWhatsapp);
  const images = (Array.isArray(imageUrl) ? imageUrl : imageUrl ? [imageUrl] : []).filter(
    (u): u is string => Boolean(u && u.trim()),
  );

  const lines: string[] = ["Merhaba Usta, arıza bildirimim var:"];

  if (customerName?.trim()) lines.push(`• Müşteri: ${customerName.trim()}`);
  if (brandModel?.trim()) lines.push(`• Motosiklet: ${brandModel.trim()}`);
  if (plate?.trim()) lines.push(`• Plaka: ${plate.trim()}`);
  if (lastKm != null) lines.push(`• Güncel KM: ${lastKm.toLocaleString("tr-TR")} km`);

  if (description?.trim()) {
    lines.push("", `Arıza Açıklaması:\n${description.trim()}`);
  }

  if (images.length === 1) {
    lines.push("", `Fotoğraf: ${images[0]}`);
  } else if (images.length > 1) {
    lines.push("", "Fotoğraflar:", ...images.map((u, idx) => `${idx + 1}. ${u}`));
  }

  const text = encodeURIComponent(lines.join("\n"));
  return number ? `https://wa.me/${number}?text=${text}` : `https://wa.me/?text=${text}`;
}
