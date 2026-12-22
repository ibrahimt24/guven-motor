"use client";

import { useState } from "react";
import { panel } from "@/lib/panelApi";
import { btnAmber, btnWa, Card, input, label } from "@/components/ui";
import { MessageCircle } from "lucide-react";
import { memberLink, parseKm, waLink } from "@/lib/utils";
import type { Customer } from "@/lib/types";

export function Switch({ on, onChange, text }: { on: boolean; onChange: (v: boolean) => void; text: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-line bg-surface px-4">
      <span className="text-sm font-medium">{text}</span>
      <span className={`relative h-7 w-12 rounded-full transition-colors ${on ? "bg-accent-amber" : "bg-line"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
      </span>
    </button>
  );
}

export default function NewCustomerTab() {
  const [f, setF] = useState({ full_name: "", phone: "", has_whatsapp: true, brand_model: "", plate: "", initial_km: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<Customer | null>(null);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsedKm = parseKm(f.initial_km);
    if (parsedKm == null) return setErr("Geçerli bir İlk KM girin (ör. 149.000).");
    setBusy(true);
    setErr(null);
    const { data, error } = await panel<Customer>("customers.create", {
      full_name: f.full_name, phone: f.phone, has_whatsapp: f.has_whatsapp, brand_model: f.brand_model,
      plate: f.plate, initial_km: parsedKm, notes: f.notes,
    });
    setBusy(false);
    if (error || !data) return setErr(error);
    setCreated(data);
  }

  if (created) {
    const msg = `Merhaba ${created.full_name}, Güven Motor bakım takip uygulamasına giriş linkiniz:\n${memberLink(created.access_token!)}`;
    return (
      <Card className="space-y-4">
        <h2 className="text-lg font-bold">✅ Kayıt oluşturuldu</h2>
        <p className="text-sm text-muted">{created.full_name} — {created.brand_model} ({created.plate})</p>
        <a href={waLink(created.phone, msg)} target="_blank" rel="noreferrer" className={btnWa}>
          <MessageCircle className="h-5 w-5" /> WhatsApp&apos;tan Giriş Linkini Gönder
        </a>
        <button
          className={btnAmber}
          onClick={() => { setCreated(null); setF({ full_name: "", phone: "", has_whatsapp: true, brand_model: "", plate: "", initial_km: "", notes: "" }); }}
        >
          Yeni Kayıt Ekle
        </button>
      </Card>
    );
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h2 className="text-lg font-bold">Yeni Kayıt</h2>
      <div><label className={label}>Ad Soyad</label><input required className={input} value={f.full_name} onChange={(e) => set("full_name", e.target.value)} /></div>
      <div><label className={label}>Telefon</label><input required inputMode="tel" className={input} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></div>
      <Switch on={f.has_whatsapp} onChange={(v) => set("has_whatsapp", v)} text="WhatsApp kullanıyor" />
      <div><label className={label}>Marka / Model</label><input required className={input} value={f.brand_model} onChange={(e) => set("brand_model", e.target.value)} /></div>
      <div><label className={label}>Plaka</label><input required className={`${input} uppercase`} value={f.plate} onChange={(e) => set("plate", e.target.value)} /></div>
      <div><label className={label}>İlk KM (zorunlu)</label><input required type="text" inputMode="numeric" placeholder="ör. 14.500" className={input} value={f.initial_km} onChange={(e) => set("initial_km", e.target.value)} /></div>
      <div><label className={label}>Ek Açıklama</label><textarea rows={3} className={`${input} py-3`} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
      {err && <p className="text-sm text-red-400">{err}</p>}
      <button disabled={busy} className={btnAmber}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
    </form>
  );
}

