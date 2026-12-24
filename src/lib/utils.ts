import type { Customer, CustomerBundle, CustomerStatus, MaintenanceLog, SelectedItem } from "./types";

export const TOKEN_KEY = "guven_motor_token";

export const ACTIONS = ["Degisti", "Yeni Parca", "Temizlendi", "Onarildi", "Kontrol Edildi"] as const;
export const ACTION_TR: Record<string, string> = {
  Degisti: "Değişti", "Yeni Parca": "Yeni Parça", Temizlendi: "Temizlendi", Onarildi: "Onarıldı", "Kontrol Edildi": "Kontrol Edildi",
};
export const STATUS_META: Record<CustomerStatus, { label: string; tone: "ok" | "info" | "wait" }> = {
  ilk_bakim: { label: "İlk Bakım", tone: "ok" },
  serviste: { label: "Serviste", tone: "info" },
  bakim_bekliyor: { label: "Bakım Bekliyor", tone: "wait" },
  tamamlandi: { label: "Tamamlandı", tone: "ok" },
};

export function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d.length <= 10 ? d + "T00:00:00" : d).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
export const fmtTime = (t?: string | null) => (t ? t.slice(0, 5) : "");

/** Kalan bakiye gibi TL tutarları: 1.250 ₺ */
export const fmtTl = (n?: number | null) => `${Number(n ?? 0).toLocaleString("tr-TR")} ₺`;

/** Bakım kaydını tek biçime çevirir (yeni kolonlar yoksa güvenli varsayılanlar). */
export function normLog(l: MaintenanceLog): MaintenanceLog {
  return {
    ...l,
    selected_items: l.selected_items ?? [],
    motorcycle_model: l.motorcycle_model ?? null,
    work_done: l.work_done ?? null,
    remaining_balance: Number(l.remaining_balance ?? 0) || 0,
  };
}

export function sortLogs(logs: MaintenanceLog[]) {
  return [...logs].sort((a, b) =>
    `${b.service_date} ${b.service_time ?? ""} ${b.created_at ?? ""}`.localeCompare(`${a.service_date} ${a.service_time ?? ""} ${a.created_at ?? ""}`),
  );
}
export function fmtKm(km?: number | null) {
  return km == null ? "-" : `${km.toLocaleString("tr-TR")} km`;
}

/**
 * KM giriş değerindeki rakam dışındaki tüm karakterleri (., ,, boşluk vb.)
 * temizleyip tam sayıya çevirir. Geçersiz veya boş ise null döner.
 */
export function parseKm(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? Math.trunc(value) : null;
  }
  if (typeof value !== "string") return null;
  const digits = value.replace(/\D/g, "");
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

/** Telefonu wa.me için uluslararası formata çevirir (TR varsayılan). */
export function waNumber(phone?: string | null) {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "90" + d.slice(1);
  else if (d.length === 10) d = "90" + d;
  return d;
}
export const waLink = (phone: string | null | undefined, text: string) =>
  `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
export const telLink = (phone?: string | null) => `tel:+${waNumber(phone)}`;
export const memberLink = (token: string) => `${window.location.origin}/m/${token}`;

export function itemText(i: SelectedItem) {
  return [i.label, ACTION_TR[i.action] ?? i.action, i.position, i.detail].filter(Boolean).join(" · ");
}

/** get_customer_by_token jsonb çıktısı: { customer, logs, reminders } */
export function toBundle(raw: unknown): CustomerBundle | null {
  const p = raw as { customer?: Customer; logs?: MaintenanceLog[]; reminders?: CustomerBundle["reminders"] } | null;
  if (!p?.customer?.id) return null;
  const logs = sortLogs((p.logs ?? []).map(normLog));
  return { customer: p.customer, logs, reminders: p.reminders ?? [] };
}

export const currentKm = (c: Pick<Customer, "last_km" | "initial_km">) => c.last_km ?? c.initial_km ?? 0;

/** En yakın aktif hatırlatıcı için ilerleme: last_km → next_km. */
export function reminderProgress(b: CustomerBundle) {
  const cur = currentKm(b.customer);
  const r = b.reminders
    .filter((x) => x.is_active && x.next_km != null)
    .sort((a, z) => a.next_km! - z.next_km!)[0];
  if (!r) return null;
  const base = r.last_km ?? 0;
  const span = Math.max(r.interval_km ?? r.next_km! - base, 1);
  return { reminder: r, pct: Math.min(100, Math.max(0, ((cur - base) / span) * 100)), remaining: Math.max(r.next_km! - cur, 0), cur };
}
