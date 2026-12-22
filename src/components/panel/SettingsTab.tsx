"use client";

import { Check, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { panel } from "@/lib/panelApi";
import type { Customer, ShopSettings } from "@/lib/types";
import { btnAmber, btnWa, Card, Empty, input, label } from "@/components/ui";
import { waLink } from "@/lib/utils";

const TEMPLATES = [
  { name: "Bakım hatırlatma", text: "Merhaba {ad}, motosikletinizin bakım zamanı yaklaştı. Randevu için bize yazabilirsiniz. — Güven Motor" },
  { name: "Kampanya duyurusu", text: "Merhaba {ad}, Güven Motor'da yeni bir kampanyamız var! Detaylar için uygulamayı açabilirsiniz." },
  { name: "Bayram / özel gün", text: "Merhaba {ad}, Güven Motor ailesi olarak özel gününüzü kutlar, güvenli sürüşler dileriz." },
  { name: "Motor hazır", text: "Merhaba {ad}, motosikletinizin bakımı tamamlandı. Teslim alabilirsiniz. — Güven Motor" },
];

export default function SettingsTab() {
  const [custs, setCusts] = useState<Pick<Customer, "id" | "full_name" | "phone" | "plate">[]>([]);
  const [text, setText] = useState(TEMPLATES[0].text);
  const [selected, setSelected] = useState<string[]>([]);
  const [sent, setSent] = useState<string[]>([]);
  const [shop, setShop] = useState<ShopSettings>({ shop_name: "", phone: "", whatsapp: "", address: "", maps_url: "", working_hours: "" });
  const [shopMsg, setShopMsg] = useState<string | null>(null);

  useEffect(() => {
    panel<typeof custs>("customers.whatsapp").then(({ data }) => setCusts(data ?? []));
    panel<ShopSettings>("shop.get").then(({ data }) => data && setShop(data));
  }, []);

  const compose = (c: (typeof custs)[number]) => text.replaceAll("{ad}", c.full_name.split(" ")[0]);
  const open = (c: (typeof custs)[number]) => {
    window.open(waLink(c.phone, compose(c)), "_blank");
    setSent((s) => [...s, c.id]);
  };
  const nextOne = custs.find((c) => selected.includes(c.id) && !sent.includes(c.id));
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function saveShop(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await panel("shop.save", { ...shop });
    setShopMsg(error ?? "Kaydedildi ✓");
  }
  const sf = (k: keyof ShopSettings, l: string, area = false, placeholder?: string) => (
    <div>
      <label className={label}>{l}</label>
      {area
        ? <textarea rows={2} className={`${input} py-3`} placeholder={placeholder} value={(shop[k] as string) ?? ""} onChange={(e) => setShop({ ...shop, [k]: e.target.value })} />
        : <input className={input} placeholder={placeholder} value={(shop[k] as string) ?? ""} onChange={(e) => setShop({ ...shop, [k]: e.target.value })} />}
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">WhatsApp Mesajları</h2>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {TEMPLATES.map((t) => (
            <button key={t.name} onClick={() => { setText(t.text); setSent([]); }} className="min-h-[48px] shrink-0 rounded-xl border border-line bg-card px-4 text-sm">{t.name}</button>
          ))}
        </div>
        <textarea rows={4} value={text} onChange={(e) => { setText(e.target.value); setSent([]); }} className={`${input} py-3`} />
        <p className="text-xs text-muted">{"{ad}"} müşterinin adıyla değişir. Yalnızca WhatsApp kullanan müşteriler listelenir.</p>

        {custs.length === 0 ? <Empty>WhatsApp kullanan müşteri yok.</Empty> : (
          <>
            <div className="flex gap-2">
              <button className="min-h-[48px] flex-1 rounded-xl border border-line text-sm" onClick={() => setSelected(selected.length === custs.length ? [] : custs.map((c) => c.id))}>
                {selected.length === custs.length ? "Seçimi Kaldır" : "Tümünü Seç"}
              </button>
              <button disabled={!nextOne} onClick={() => nextOne && open(nextOne)} className={`${btnWa} !w-auto flex-[2]`}>
                {nextOne ? `Sıradaki: ${nextOne.full_name.split(" ")[0]}` : `Toplu (${selected.length})`}
              </button>
            </div>
            {custs.map((c) => (
              <Card key={c.id} className="flex items-center gap-3 !py-2">
                <button onClick={() => toggle(c.id)} aria-label="Seç" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${selected.includes(c.id) ? "border-accent-amber bg-accent-amber text-canvas" : "border-line"}`}>
                  {selected.includes(c.id) && <Check className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{c.full_name}</div>
                  <div className="truncate text-xs text-muted">{c.plate}</div>
                </div>
                <button onClick={() => open(c)} aria-label="WhatsApp" className={`flex h-12 w-12 items-center justify-center rounded-xl ${sent.includes(c.id) ? "bg-surface text-accent-whatsapp" : "bg-accent-whatsapp text-white"}`}>
                  {sent.includes(c.id) ? <Check className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
                </button>
              </Card>
            ))}
          </>
        )}
      </section>

      <form onSubmit={saveShop} className="space-y-4">
        <h2 className="text-lg font-bold">Dükkan Ayarları</h2>
        {sf("shop_name", "Dükkan adı")}{sf("phone", "Telefon")}{sf("whatsapp", "WhatsApp")}{sf("address", "Adres", true)}{sf("maps_url", "Google Maps Konum Linki", false, "https://maps.app.goo.gl/...")}{sf("working_hours", "Çalışma saatleri", true)}
        {shopMsg && <p className="text-sm text-muted">{shopMsg}</p>}
        <button className={btnAmber}>Kaydet</button>
      </form>
    </div>
  );
}

