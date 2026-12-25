"use client";

import { Camera, Loader2, Package, Pencil, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { compressProductImage } from "@/lib/panelApi";
import type { Product, ProductCategory } from "@/lib/types";
import { Badge, btnAmber, btnGhost, Card, Empty, input, label, Spinner } from "@/components/ui";
import { fmtTl, parseKm } from "@/lib/utils";
import { Switch } from "./NewCustomerTab";

const MAX_IMAGES = 3;
const CAT_LABEL: Record<ProductCategory, string> = {
  accessory: "Aksesuar",
  spare_part: "Yedek Parça",
};

type FormState = {
  id: string;
  category: ProductCategory;
  title: string;
  price: string;
  description: string;
  images: string[];
  is_active: boolean;
};

const makeBlank = (category: ProductCategory): FormState => ({
  id: "",
  category,
  title: "",
  price: "",
  description: "",
  images: [],
  is_active: true,
});

export default function ProductsTab() {
  const [activeTab, setActiveTab] = useState<ProductCategory>("accessory");
  const [list, setList] = useState<Product[] | null>(null);
  const [f, setF] = useState<FormState>(makeBlank("accessory"));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // Bu oturumda yüklenip henüz ürüne kaydedilmemiş görseller (vazgeçilirse Storage'dan silinir)
  const pendingUploadsRef = useRef<string[]>([]);
  const formRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/panel/products");
      const j = (await r.json()) as { data?: Product[]; error?: string };
      if (!r.ok) {
        setErr(j.error ?? "Ürünler yüklenemedi.");
        setList([]);
        return;
      }
      setList(j.data ?? []);
    } catch {
      setErr("Bağlantı hatası.");
      setList([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function deleteStorageUrl(url: string) {
    await fetch("/api/panel/products/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }).catch(() => {});
  }

  async function cleanupPendingUploads() {
    const urls = [...pendingUploadsRef.current];
    pendingUploadsRef.current = [];
    await Promise.all(urls.map(deleteStorageUrl));
  }

  function resetForm(cat: ProductCategory = activeTab) {
    void cleanupPendingUploads();
    setF(makeBlank(cat));
    setErr(null);
  }

  function startEdit(p: Product) {
    void cleanupPendingUploads();
    setErr(null);
    setMsg(null);
    setActiveTab(p.category);
    setF({
      id: p.id,
      category: p.category,
      title: p.title,
      price: p.price ? Number(p.price).toLocaleString("tr-TR") : "",
      description: p.description ?? "",
      images: p.images ?? [],
      is_active: p.is_active,
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handlePick(fileList: FileList | null) {
    const selected = Array.from(fileList ?? []);
    if (!selected.length) return;
    const room = MAX_IMAGES - f.images.length;
    if (room <= 0) return setErr(`En fazla ${MAX_IMAGES} fotoğraf ekleyebilirsiniz.`);

    setUploading(true);
    setErr(null);
    const slice = selected.slice(0, room);
    const added: string[] = [];

    try {
      for (const raw of slice) {
        const compressed = await compressProductImage(raw);
        const fd = new FormData();
        fd.append("file", compressed);
        const r = await fetch("/api/panel/products/upload", { method: "POST", body: fd });
        const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!r.ok || !j.url) throw new Error(j.error || "Fotoğraf yüklenemedi.");
        pendingUploadsRef.current.push(j.url);
        added.push(j.url);
      }
      setF((prev) => ({ ...prev, images: [...prev.images, ...added].slice(0, MAX_IMAGES) }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fotoğraf yüklenemedi.");
      if (added.length) {
        setF((prev) => ({ ...prev, images: [...prev.images, ...added].slice(0, MAX_IMAGES) }));
      }
    } finally {
      setUploading(false);
    }
  }

  async function removeImage(url: string) {
    setF((prev) => ({ ...prev, images: prev.images.filter((u) => u !== url) }));
    if (pendingUploadsRef.current.includes(url)) {
      pendingUploadsRef.current = pendingUploadsRef.current.filter((u) => u !== url);
      await deleteStorageUrl(url);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    if (!f.title.trim()) return setErr("Ürün adı gerekli.");

    setSaving(true);
    try {
      const payload = {
        id: f.id || undefined,
        category: f.category,
        title: f.title.trim(),
        price: parseKm(f.price) ?? 0,
        description: f.description.trim(),
        images: f.images.slice(0, MAX_IMAGES),
        is_active: f.is_active,
      };
      const r = await fetch("/api/panel/products", {
        method: f.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setErr(j.error || "Ürün kaydedilemedi.");
        return;
      }
      pendingUploadsRef.current = [];
      setMsg(f.id ? "Ürün güncellendi ✓" : "Ürün eklendi ✓");
      setActiveTab(f.category);
      setF(makeBlank(f.category));
      await load();
    } catch {
      setErr("Bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct(p: Product) {
    if (!confirm(`"${p.title}" ürünü ve fotoğrafları silinsin mi?`)) return;
    const r = await fetch(`/api/panel/products?id=${encodeURIComponent(p.id)}`, { method: "DELETE" });
    if (r.ok) {
      if (f.id === p.id) setF(makeBlank(activeTab));
      load();
    }
  }

  const filtered = (list ?? []).filter((p) => p.category === activeTab);

  return (
    <div className="space-y-4">
      {/* Üst iki sekme */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-1">
        {(["accessory", "spare_part"] as ProductCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setActiveTab(cat);
              if (!f.id) setF((prev) => ({ ...prev, category: cat }));
            }}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
              activeTab === cat ? "bg-accent-amber text-canvas" : "text-muted hover:text-ink"
            }`}
          >
            {CAT_LABEL[cat]}
          </button>
        ))}
      </div>

      {/* Form */}
      <div ref={formRef} className="scroll-mt-20">
        <Card className={`space-y-4 ${f.id ? "border-accent-amber ring-1 ring-accent-amber" : ""}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{f.id ? "Ürünü Düzenle" : "Yeni Ürün Ekle"}</h2>
            {f.id && (
              <button type="button" onClick={() => resetForm(activeTab)} className="min-h-[36px] px-2 text-sm text-muted">
                Vazgeç
              </button>
            )}
          </div>

          <form onSubmit={save} className="space-y-4">
            <div>
              <label className={label}>Kategori</label>
              <select
                className={input}
                value={f.category}
                onChange={(e) => setF({ ...f, category: e.target.value as ProductCategory })}
              >
                <option value="accessory">Aksesuar</option>
                <option value="spare_part">Yedek Parça</option>
              </select>
            </div>

            <div>
              <label className={label}>Fotoğraflar ({f.images.length}/{MAX_IMAGES})</label>
              <label className={`${btnGhost} cursor-pointer ${f.images.length >= MAX_IMAGES || uploading ? "pointer-events-none opacity-50" : ""}`}>
                {uploading ? <Loader2 className="h-5 w-5 animate-spin text-accent-amber" /> : <Camera className="h-5 w-5 text-accent-amber" />}
                {uploading ? "Sıkıştırılıp yükleniyor…" : "Fotoğraf Ekle / Çek"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handlePick(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
              <p className="mt-1 text-xs text-muted">
                Görseller yüklenmeden önce otomatik küçültülür (maks. 1080px, WebP/JPEG).
              </p>
              {f.images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {f.images.map((url) => (
                    <div key={url} className="relative aspect-square overflow-hidden rounded-xl border border-line bg-surface">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => void removeImage(url)}
                        aria-label="Fotoğrafı kaldır"
                        className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-canvas/85 text-ink"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className={label}>Ürün Adı</label>
              <input
                required
                className={input}
                placeholder="ör. Kask / Ön Fren Balatası"
                value={f.title}
                onChange={(e) => setF({ ...f, title: e.target.value })}
              />
            </div>

            <div>
              <label className={label}>Fiyat (TL)</label>
              <input
                type="text"
                inputMode="numeric"
                className={input}
                placeholder="ör. 1.250"
                value={f.price}
                onChange={(e) => setF({ ...f, price: e.target.value })}
              />
            </div>

            <div>
              <label className={label}>Açıklama / Gelen Ürün Bilgisi</label>
              <textarea
                rows={3}
                className={`${input} py-3`}
                placeholder="Uyumlu motor modelleri, stok veya detay notu…"
                value={f.description}
                onChange={(e) => setF({ ...f, description: e.target.value })}
              />
            </div>

            <Switch on={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} text="Müşteri ekranında göster" />

            {err && <p className="text-sm text-red-400">{err}</p>}
            {msg && <p className="text-sm font-medium text-status-ok">{msg}</p>}

            <button type="submit" disabled={saving || uploading} className={btnAmber}>
              {saving && <Loader2 className="h-5 w-5 animate-spin" />}
              {f.id ? "Ürünü Güncelle" : "Ürünü Kaydet"}
            </button>
            {f.id && (
              <button type="button" onClick={() => resetForm(activeTab)} className={btnGhost}>
                Vazgeç
              </button>
            )}
          </form>
        </Card>
      </div>

      {/* Liste */}
      <h3 className="pt-1 font-bold">{CAT_LABEL[activeTab]} Listesi</h3>
      {list === null ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <Empty>Bu kategoride henüz ürün bulunmuyor.</Empty>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => {
            const isEditing = f.id === p.id;
            const cover = p.images?.[0];
            return (
              <Card key={p.id} className={`flex items-start gap-3 ${isEditing ? "border-accent-amber ring-1 ring-accent-amber" : ""}`}>
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-surface">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt={p.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted">
                      <Package className="h-7 w-7" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={p.category === "accessory" ? "info" : "wait"}>{CAT_LABEL[p.category]}</Badge>
                    {!p.is_active && <Badge tone="wait">Pasif</Badge>}
                  </div>
                  <div className="truncate font-bold">{p.title}</div>
                  <div className="text-sm font-bold text-accent-amber">{fmtTl(p.price)}</div>
                  {p.description && <p className="line-clamp-2 text-xs text-muted">{p.description}</p>}
                  <div className="flex items-center gap-2 pt-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-accent-amber transition-colors hover:bg-card"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeProduct(p)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-red-400 transition-colors hover:bg-card"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Sil
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
