"use client";

import { Camera, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { compressImage, panel } from "@/lib/panelApi";
import type { Campaign } from "@/lib/types";
import { Badge, btnAmber, btnGhost, CampaignCard, Card, Empty, input, label } from "@/components/ui";
import { Switch } from "./NewCustomerTab";

const MAX_ACTIVE = 5;
const blank = { id: "", title: "", description: "", badge_text: "", image_url: "", is_active: true, sort_order: "0" };

export default function CampaignsTab() {
  const [list, setList] = useState<Campaign[]>([]);
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await panel<Campaign[]>("campaigns.list");
    setList(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const activeOthers = list.filter((c) => c.is_active && c.id !== f.id).length;

  function startEdit(c: Campaign) {
    setErr(null);
    setF({
      id: c.id,
      title: c.title,
      description: c.description ?? "",
      badge_text: c.badge_text ?? "",
      image_url: c.image_url ?? "",
      is_active: c.is_active,
      sort_order: String(c.sort_order ?? 0),
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true); setErr(null);
    const fd = new FormData();
    fd.append("file", await compressImage(file));
    const r = await fetch("/api/panel/upload", { method: "POST", body: fd });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setErr("Görsel yüklenemedi: " + j.error);
    setF((p) => ({ ...p, image_url: j.url }));
  }

  async function save() {
    setErr(null);
    if (!f.title.trim()) return setErr("Başlık gerekli.");
    if (f.is_active && activeOthers >= MAX_ACTIVE) return setErr(`En fazla ${MAX_ACTIVE} aktif kampanya olabilir. Önce birini pasif yapın.`);
    const { error } = await panel("campaigns.save", { ...f, id: f.id || undefined });
    if (error) return setErr(error);
    setF(blank); load();
  }

  return (
    <div ref={formRef} className="scroll-mt-20 space-y-4">
      <h2 className="text-lg font-bold">{f.id ? "Kampanyayı Düzenle" : "Yeni Kampanya"}</h2>
      <CampaignCard c={{ title: f.title, description: f.description, badge_text: f.badge_text, image_url: f.image_url }} />
      <label className={`${btnGhost} cursor-pointer`}>
        <Camera className="h-5 w-5 text-accent-amber" /> {busy ? "Yükleniyor…" : "Görsel Seç (Kamera / Galeri)"}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <div><label className={label}>Sol üst rozet metni</label><input className={input} placeholder="%20 İndirimli" value={f.badge_text} onChange={(e) => setF({ ...f, badge_text: e.target.value })} /></div>
      <div><label className={label}>Başlık</label><input className={input} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
      <div><label className={label}>Kısa açıklama</label><textarea rows={2} className={`${input} py-3`} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
      <div><label className={label}>Sıra (küçük önce)</label><input type="number" inputMode="numeric" className={input} value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} /></div>
      <Switch on={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} text={`Aktif (${activeOthers + (f.is_active ? 1 : 0)}/${MAX_ACTIVE})`} />
      {err && <p className="text-sm text-red-400">{err}</p>}
      <button onClick={save} className={btnAmber}>{f.id ? "Güncelle" : "Kaydet"}</button>
      {f.id && <button onClick={() => { setF(blank); setErr(null); }} className={btnGhost}>Vazgeç</button>}

      <h3 className="pt-2 font-bold">Kampanyalar</h3>
      {list.length === 0 ? <Empty>Kampanya yok.</Empty> : list.map((c) => {
        const isEditing = f.id === c.id;
        return (
          <Card key={c.id} className={`flex items-center gap-2 ${isEditing ? "border-accent-amber ring-1 ring-accent-amber" : ""}`}>
            <button type="button" className="min-h-[48px] min-w-0 flex-1 text-left" onClick={() => startEdit(c)}>
              <div className="truncate font-semibold">{c.title}</div>
              <Badge tone={c.is_active ? "ok" : "wait"}>{c.is_active ? "Aktif" : "Pasif"}</Badge>
            </button>
            <button
              type="button"
              onClick={() => startEdit(c)}
              aria-label="Düzenle"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-accent-amber transition-colors hover:bg-card"
            >
              <Pencil className="h-4 w-4" /> Düzenle
            </button>
            <button
              type="button"
              aria-label="Sil"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-red-400 transition-colors hover:bg-surface"
              onClick={async () => {
                if (confirm("Kampanya silinsin mi?")) {
                  await panel("campaigns.delete", { id: c.id });
                  if (isEditing) setF(blank);
                  load();
                }
              }}
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </Card>
        );
      })}
    </div>
  );
}
