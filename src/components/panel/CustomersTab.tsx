"use client";

import { ArrowLeft, Bell, Check, ChevronRight, History, Info, Link2, MessageCircle, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { panel } from "@/lib/panelApi";
import type { Customer, CustomerStatus, MaintAction, MaintenanceLog, QuickItem, Reminder, SelectedItem } from "@/lib/types";
import { Badge, btnAmber, btnGhost, btnWa, Card, Empty, input, label, Spinner } from "@/components/ui";
import { ACTION_TR, ACTIONS, currentKm, fmtDate, fmtKm, fmtTime, fmtTl, itemText, memberLink, parseKm, STATUS_META, waLink } from "@/lib/utils";
import { Switch } from "./NewCustomerTab";

export default function CustomersTab() {
  const [list, setList] = useState<Customer[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Customer | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await panel<Customer[]>("customers.list");
    if (error) setErr(error);
    setList(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr");
    const compact = s.replace(/\s/g, "");
    if (!s) return list ?? [];
    return (list ?? []).filter((c) =>
      [c.full_name, c.plate, c.brand_model].some((v) => {
        const t = (v ?? "").toLocaleLowerCase("tr");
        return t.includes(s) || t.replace(/\s/g, "").includes(compact);
      }),
    );
  }, [list, q]);

  if (open) return <CustomerDetail customer={open} onBack={() => { setOpen(null); load(); }} onChange={setOpen} />;

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="İsim, plaka veya model ara…" className={`${input} pl-12`} />
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
      {list === null ? <Spinner /> : filtered.length === 0 ? <Empty>Müşteri bulunamadı.</Empty> : (
        filtered.map((c) => (
          <button key={c.id} onClick={() => setOpen(c)} className="flex min-h-[72px] w-full items-center gap-3 rounded-2xl border border-line bg-card p-4 text-left active:bg-surface">
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{c.full_name}</div>
              <div className="truncate text-sm text-muted">{c.brand_model} · {fmtKm(currentKm(c))}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-bold tracking-wide text-accent-amber">{c.plate}</span>
                {c.status && <Badge tone={STATUS_META[c.status].tone}>{STATUS_META[c.status].label}</Badge>}
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-muted" />
          </button>
        ))
      )}
    </div>
  );
}

type Sub = "info" | "logs" | "reminders" | "link";

function CustomerDetail({ customer, onBack, onChange }: { customer: Customer; onBack: () => void; onChange: (c: Customer) => void }) {
  const [sub, setSub] = useState<Sub>("info");
  const items: { id: Sub; label: string; icon: typeof Info }[] = [
    { id: "info", label: "Bilgiler", icon: Info },
    { id: "logs", label: "Bakım", icon: History },
    { id: "reminders", label: "Hatırlatıcı", icon: Bell },
    { id: "link", label: "Link Gönder", icon: Link2 },
  ];
  return (
    <div className="fixed inset-0 z-[55] mx-auto flex max-w-lg flex-col bg-canvas">
      <div className="flex items-center gap-2 border-b border-line px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button onClick={onBack} aria-label="Geri" className="flex h-12 w-12 items-center justify-center rounded-xl"><ArrowLeft className="h-6 w-6" /></button>
        <div className="min-w-0">
          <div className="truncate font-bold">{customer.full_name}</div>
          <div className="truncate text-xs text-muted">{customer.brand_model} · {customer.plate}</div>
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {sub === "info" && <InfoForm customer={customer} onSaved={onChange} />}
        {sub === "logs" && <LogsPane customer={customer} onKm={(km) => onChange({ ...customer, last_km: km })} />}
        {sub === "reminders" && <RemindersPane customer={customer} />}
        {sub === "link" && <LinkPane customer={customer} onChange={onChange} />}
      </div>
      <nav className="border-t border-line bg-canvas/95 backdrop-blur safe-bottom">
        <div className="grid grid-cols-4">
          {items.map(({ id, label: l, icon: Icon }) => (
            <button key={id} onClick={() => setSub(id)} className={`flex min-h-[64px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${sub === id ? "text-accent-amber" : "text-muted"}`}>
              <Icon className="h-6 w-6" />{l}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function InfoForm({ customer, onSaved }: { customer: Customer; onSaved: (c: Customer) => void }) {
  const [f, setF] = useState({
    full_name: customer.full_name, phone: customer.phone ?? "", has_whatsapp: customer.has_whatsapp,
    brand_model: customer.brand_model ?? "", plate: customer.plate ?? "",
    initial_km: customer.initial_km != null ? customer.initial_km.toLocaleString("tr-TR") : "",
    notes: customer.notes ?? "", status: (customer.status ?? "ilk_bakim") as CustomerStatus,
  });
  const [msg, setMsg] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsedInitialKm = parseKm(f.initial_km);
    if (f.initial_km.trim() && parsedInitialKm == null) return setMsg("Geçerli bir İlk KM girin.");
    const { data, error } = await panel<Customer>("customers.update", {
      id: customer.id, ...f, initial_km: parsedInitialKm,
    });
    if (error || !data) return setMsg(error);
    onSaved(data);
    setMsg("Kaydedildi ✓");
  }
  const t = (k: "full_name" | "phone" | "brand_model" | "plate" | "initial_km", l: string, extra = "", mode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]) => (
    <div><label className={label}>{l}</label><input type="text" inputMode={mode} className={`${input} ${extra}`} value={f[k]} onChange={(e) => set(k, e.target.value)} /></div>
  );
  return (
    <form onSubmit={save} className="space-y-4">
      {t("full_name", "Ad Soyad")}{t("phone", "Telefon", "", "tel")}
      <Switch on={f.has_whatsapp} onChange={(v) => set("has_whatsapp", v)} text="WhatsApp kullanıyor" />
      {t("brand_model", "Marka / Model")}{t("plate", "Plaka", "uppercase")}{t("initial_km", "İlk KM", "", "numeric")}
      <div>
        <label className={label}>Durum</label>
        <select className={input} value={f.status} onChange={(e) => set("status", e.target.value as CustomerStatus)}>
          {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>
      <div><label className={label}>Ek Açıklama</label><textarea rows={3} className={`${input} py-3`} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
      {msg && <p className="text-sm text-muted">{msg}</p>}
      <button className={btnAmber}>Kaydet</button>
    </form>
  );
}

function LogsPane({ customer, onKm }: { customer: Customer; onKm: (km: number) => void }) {
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [quick, setQuick] = useState<QuickItem[]>([]);
  const [sel, setSel] = useState<(SelectedItem & { key: string; has_detail: boolean; ph: string | null })[]>([]);
  const [km, setKm] = useState(currentKm(customer).toLocaleString("tr-TR"));
  const today = () => new Date().toLocaleDateString("sv-SE");
  const [date, setDate] = useState(today());
  const [model, setModel] = useState(customer.brand_model ?? "");
  const [work, setWork] = useState("");
  const [balance, setBalance] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [edit, setEdit] = useState(false);
  const [nq, setNq] = useState({ category: "", label: "", default_action: "Degisti" as MaintAction, has_detail_input: false, detail_placeholder: "" });
  const [err, setErr] = useState<string | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [resetIds, setResetIds] = useState<string[]>([]);
  const touchedRemIds = useRef<Set<string>>(new Set());
  const [addRem, setAddRem] = useState(false);
  const [newRemType, setNewRemType] = useState(REMINDER_TYPES[0].type);
  const [newRemTitle, setNewRemTitle] = useState(REMINDER_TYPES[0].title);
  const [newRemInterval, setNewRemInterval] = useState("");

  const load = useCallback(async () => {
    const [l, q, r] = await Promise.all([
      panel<MaintenanceLog[]>("logs.list", { customer_id: customer.id }),
      panel<QuickItem[]>("quick.list"),
      panel<Reminder[]>("reminders.list", { customer_id: customer.id }),
    ]);
    setLogs(l.data ?? []);
    setQuick(q.data ?? []);
    setReminders((r.data ?? []).filter((x) => x.is_active));
  }, [customer.id]);
  useEffect(() => { load(); }, [load]);

  // Yapılan işler veya hızlı seçimler bir hatırlatıcı başlığıyla eşleşirse otomatik işaretle (usta elle değiştirdiyse ezme)
  useEffect(() => {
    if (editingId || !reminders.length) return;
    const haystack = [work, ...sel.map((s) => `${s.label} ${s.detail ?? ""}`)]
      .join(" ")
      .toLocaleLowerCase("tr");
    setResetIds((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (const r of reminders) {
        if (touchedRemIds.current.has(r.id)) continue;
        const title = r.title.toLocaleLowerCase("tr").trim();
        const keywords = title
          .split(/\s+/)
          .filter((w) => w.length >= 3 && w !== "bakım" && w !== "bakımı" && w !== "kontrolü" && w !== "kontrol");
        const matched = Boolean(
          haystack.trim() && (haystack.includes(title) || keywords.some((w) => haystack.includes(w))),
        );
        if (matched && !next.has(r.id)) {
          next.add(r.id);
          changed = true;
        } else if (!matched && next.has(r.id)) {
          next.delete(r.id);
          changed = true;
        }
      }
      return changed ? [...next] : prev;
    });
  }, [work, sel, reminders, editingId]);

  function toggleResetReminder(id: string) {
    touchedRemIds.current.add(id);
    setResetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const groups = useMemo(() => {
    const m = new Map<string, QuickItem[]>();
    quick.forEach((i) => m.set(i.category, [...(m.get(i.category) ?? []), i]));
    return [...m.entries()];
  }, [quick]);

  const toggle = (i: QuickItem) =>
    setSel((s) => s.some((x) => x.key === i.id) ? s.filter((x) => x.key !== i.id)
      : [...s, { key: i.id, label: i.label, action: i.default_action, position: "", detail: "", has_detail: i.has_detail_input, ph: i.detail_placeholder }]);
  const patch = (key: string, p: Partial<SelectedItem>) => setSel((s) => s.map((x) => (x.key === key ? { ...x, ...p } : x)));

  function resetForm() {
    setEditingId(null);
    setSel([]);
    setWork("");
    setBalance("");
    setDate(today());
    setModel(customer.brand_model ?? "");
    setKm(currentKm(customer).toLocaleString("tr-TR"));
    setResetIds([]);
    touchedRemIds.current.clear();
    setAddRem(false);
    setNewRemType(REMINDER_TYPES[0].type);
    setNewRemTitle(REMINDER_TYPES[0].title);
    setNewRemInterval("");
    setErr(null);
  }

  function startEdit(l: MaintenanceLog) {
    setEditingId(l.id);
    setSel([]);
    setDate(l.service_date);
    setKm(l.km != null ? l.km.toLocaleString("tr-TR") : "");
    setModel(l.motorcycle_model ?? customer.brand_model ?? "");
    setWork(l.work_done ?? l.notes ?? "");
    setBalance(l.remaining_balance ? String(Number(l.remaining_balance).toLocaleString("tr-TR")) : "");
    setErr(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save() {
    setErr(null);
    const parsedKm = parseKm(km);
    if (!editingId && !sel.length && !work.trim()) return setErr("Yapılan işleri yazın veya hızlı seçim yapın.");
    if (editingId && !work.trim()) return setErr("Yapılan işler boş bırakılamaz.");
    if (parsedKm == null) return setErr("Geçerli bir bakım KM girin (ör. 149.000).");

    let newReminder: { reminder_type: string; title: string; interval_km: number } | undefined;
    if (!editingId && addRem) {
      const parsedInterval = parseKm(newRemInterval);
      if (!newRemTitle.trim() || parsedInterval == null || parsedInterval <= 0) {
        return setErr("Yeni hatırlatıcı için başlık ve geçerli bakım aralığı (KM) girin.");
      }
      newReminder = { reminder_type: newRemType, title: newRemTitle.trim(), interval_km: parsedInterval };
    }

    const common = { km: parsedKm, service_date: date, motorcycle_model: model, work_done: work, remaining_balance: balance };
    const { error } = editingId
      ? await panel("logs.update", { id: editingId, ...common })
      : await panel("logs.create", {
          customer_id: customer.id,
          ...common,
          selected_items: sel.map(({ label: l, action, position, detail }) => ({ label: l, action, position, detail })),
          reset_reminder_ids: resetIds,
          new_reminder: newReminder,
        });
    if (error) return setErr(error);
    if (parsedKm > currentKm(customer)) onKm(parsedKm);
    resetForm();
    load();
  }

  async function addQuick() {
    if (!nq.label.trim()) return;
    const { error } = await panel("quick.create", nq);
    if (error) return setErr(error);
    setNq({ ...nq, label: "", detail_placeholder: "", has_detail_input: false });
    load();
  }

  return (
    <>
      <div ref={formRef} className="scroll-mt-4" />
      <Card className={`space-y-4 ${editingId ? "border-accent-amber ring-1 ring-accent-amber" : ""}`}>
        <div className="flex items-center justify-between">
          <h3 className="font-bold">{editingId ? "Bakım Kaydını Düzenle" : "Yeni Bakım Kaydı"}</h3>
          {editingId && <button type="button" onClick={resetForm} className="min-h-[40px] px-2 text-sm text-muted">Vazgeç</button>}
        </div>
        <div><label className={label}>Bakım Tarihi</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} /></div>
        <div><label className={label}>Bakım KM</label><input type="text" inputMode="numeric" placeholder="ör. 149.000" value={km} onChange={(e) => setKm(e.target.value)} className={`${input} min-h-[56px] text-xl font-semibold`} /></div>
        <div><label className={label}>Motosiklet Modeli</label><input value={model} onChange={(e) => setModel(e.target.value)} className={input} /></div>

        {!editingId && (<>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted">Hızlı seçimler (isteğe bağlı)</span>
          <button onClick={() => setEdit(!edit)} className="flex min-h-[48px] items-center gap-1 px-2 text-sm text-accent-amber">
            <Pencil className="h-4 w-4" /> {edit ? "Bitti" : "Listeyi düzenle"}
          </button>
        </div>
        {groups.length === 0 && <p className="text-sm text-muted">Hızlı seçim yok. &quot;Listeyi düzenle&quot; ile ekleyin.</p>}
        {groups.map(([g, its]) => (
          <div key={g}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{g}</div>
            <div className="flex flex-wrap gap-2">
              {its.map((i) => {
                const on = sel.some((x) => x.key === i.id);
                return edit ? (
                  <span key={i.id} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface pl-3 text-sm">
                    {i.label}
                    <button aria-label="Sil" className="flex h-11 w-11 items-center justify-center text-red-400"
                      onClick={async () => { await panel("quick.delete", { id: i.id }); load(); }}><Trash2 className="h-4 w-4" /></button>
                  </span>
                ) : (
                  <button key={i.id} onClick={() => toggle(i)}
                    className={`min-h-[44px] rounded-xl border px-3 text-sm ${on ? "border-accent-amber bg-accent-amber font-semibold text-canvas" : "border-line bg-surface"}`}>
                    {on && <Check className="mr-1 inline h-4 w-4" />}{i.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {edit && (
          <div className="space-y-2 rounded-xl border border-dashed border-line p-3">
            <input list="cats" className={input} placeholder="Kategori (ör: Yağ, Fren)" value={nq.category} onChange={(e) => setNq({ ...nq, category: e.target.value })} />
            <datalist id="cats">{groups.map(([g]) => <option key={g} value={g} />)}</datalist>
            <input className={input} placeholder="Yeni madde (ör: Ön balata)" value={nq.label} onChange={(e) => setNq({ ...nq, label: e.target.value })} />
            <select className={input} value={nq.default_action} onChange={(e) => setNq({ ...nq, default_action: e.target.value as MaintAction })}>
              {ACTIONS.map((a) => <option key={a} value={a}>{ACTION_TR[a]}</option>)}
            </select>
            <Switch on={nq.has_detail_input} onChange={(v) => setNq({ ...nq, has_detail_input: v })} text="Detay girişi (marka/model vb.)" />
            {nq.has_detail_input && <input className={input} placeholder="Detay ipucu (ör: Yağ markası)" value={nq.detail_placeholder} onChange={(e) => setNq({ ...nq, detail_placeholder: e.target.value })} />}
            <button onClick={addQuick} className={btnGhost}><Plus className="h-5 w-5" /> Maddeyi Ekle</button>
          </div>
        )}

        {sel.length > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-muted">Seçilen işlemler</div>
            {sel.map((s) => (
              <div key={s.key} className="space-y-2 rounded-xl border border-line bg-surface p-3">
                <div className="font-semibold">{s.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  <select className={input} value={s.action} onChange={(e) => patch(s.key, { action: e.target.value as MaintAction })}>
                    {ACTIONS.map((a) => <option key={a} value={a}>{ACTION_TR[a]}</option>)}
                  </select>
                  <select className={input} value={s.position ?? ""} onChange={(e) => patch(s.key, { position: e.target.value })}>
                    <option value="">Konum yok</option><option>Ön</option><option>Arka</option><option>Ön-Arka</option>
                  </select>
                </div>
                {s.has_detail && <input className={input} placeholder={s.ph ?? "Detay"} value={s.detail ?? ""} onChange={(e) => patch(s.key, { detail: e.target.value })} />}
              </div>
            ))}
          </div>
        )}

        </>)}

        <div><label className={label}>Yapılan İşler</label><textarea rows={4} value={work} onChange={(e) => setWork(e.target.value)} placeholder="Ör. Yağ değişti, ön balata yenilendi…" className={`${input} py-3`} /></div>
        <div><label className={label}>Kalan Bakiye (TL, opsiyonel)</label><input type="text" inputMode="numeric" placeholder="0" value={balance} onChange={(e) => setBalance(e.target.value)} className={input} /></div>

        {!editingId && (
          <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <Bell className="h-4 w-4 text-accent-amber" /> Hatırlatıcıları Güncelle
              </span>
              <button
                type="button"
                onClick={() => setAddRem((v) => !v)}
                className="min-h-[36px] rounded-lg px-2 text-xs font-semibold text-accent-amber transition-colors hover:bg-card"
              >
                {addRem ? "İptal" : "+ Yeni hatırlatıcı ekle"}
              </button>
            </div>

            {reminders.length > 0 && (
              <div className="space-y-2">
                {reminders.map((r) => {
                  const checked = resetIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => toggleResetReminder(r.id)}
                      className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                        checked ? "border-accent-amber bg-accent-amber/10" : "border-line bg-card"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          checked ? "border-accent-amber bg-accent-amber text-canvas" : "border-line bg-surface"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{r.title}</span>
                        <span className="block text-xs text-muted">
                          Sonraki: {fmtKm(r.next_km)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {addRem && (
              <div className="space-y-2 rounded-xl border border-dashed border-line bg-card p-3">
                <select
                  className={input}
                  value={newRemType}
                  onChange={(e) => {
                    setNewRemType(e.target.value);
                    const found = REMINDER_TYPES.find((rt) => rt.type === e.target.value);
                    if (found) setNewRemTitle(found.title);
                  }}
                >
                  {REMINDER_TYPES.map((rt) => (
                    <option key={rt.type} value={rt.type}>{rt.title}</option>
                  ))}
                </select>
                <input
                  className={input}
                  placeholder="Başlık (ör. Yağ bakımı)"
                  value={newRemTitle}
                  onChange={(e) => setNewRemTitle(e.target.value)}
                />
                <input
                  className={input}
                  type="text"
                  inputMode="numeric"
                  placeholder="Bakım aralığı KM (ör. 3.000)"
                  value={newRemInterval}
                  onChange={(e) => setNewRemInterval(e.target.value)}
                />
              </div>
            )}
          </div>
        )}

        {err && <p className="text-sm text-red-400">{err}</p>}
        <button onClick={save} className={btnAmber}>{editingId ? "Değişiklikleri Kaydet" : "Bakım Kaydını Kaydet"}</button>
      </Card>

      <h3 className="font-bold">Geçmiş</h3>
      {logs.length === 0 ? <Empty>Henüz bakım kaydı bulunmuyor.</Empty> : logs.map((l) => {
        const bal = Number(l.remaining_balance ?? 0);
        const isEditing = editingId === l.id;
        return (
          <Card key={l.id} className={`space-y-2.5 ${isEditing ? "border-accent-amber ring-1 ring-accent-amber" : ""}`}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-semibold">
                {fmtDate(l.service_date)}{l.service_time ? ` · ${fmtTime(l.service_time)}` : ""}
              </span>
              <Badge tone="ok">{fmtKm(l.km)}</Badge>
            </div>
            {l.motorcycle_model && <div className="text-sm font-medium text-muted">{l.motorcycle_model}</div>}
            {l.work_done && <p className="whitespace-pre-line text-sm leading-relaxed">{l.work_done}</p>}
            {(l.selected_items ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {l.selected_items.map((x, i) => (
                  <span key={i} className="rounded-lg bg-surface px-2 py-1 text-xs">{itemText(x)}</span>
                ))}
              </div>
            )}
            {l.notes && <p className="text-sm text-muted">{l.notes}</p>}
            {bal > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-accent-amber/60 bg-accent-amber/10 px-3 py-2">
                <span className="text-xs font-semibold text-accent-amber">Kalan Bakiye</span>
                <span className="text-sm font-bold text-accent-amber">{fmtTl(bal)}</span>
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => startEdit(l)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-accent-amber transition-colors hover:bg-card"
              >
                <Pencil className="h-3.5 w-3.5" /> Düzenle
              </button>
              <button
                type="button"
                aria-label="Sil"
                onClick={async () => {
                  if (confirm("Bu kayıt silinsin mi?")) {
                    await panel("logs.delete", { id: l.id });
                    if (isEditing) resetForm();
                    load();
                  }
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-red-400 transition-colors hover:bg-card"
              >
                <Trash2 className="h-3.5 w-3.5" /> Sil
              </button>
            </div>
          </Card>
        );
      })}
    </>
  );
}

const REMINDER_TYPES = [
  { type: "yag_bakimi", title: "Yağ bakımı" },
  { type: "genel_bakim", title: "Genel bakım" },
  { type: "fren", title: "Fren kontrolü" },
  { type: "zincir", title: "Zincir bakımı" },
  { type: "diger", title: "Diğer" },
];

function RemindersPane({ customer }: { customer: Customer }) {
  const [list, setList] = useState<Reminder[]>([]);
  const [type, setType] = useState(REMINDER_TYPES[0].type);
  const [title, setTitle] = useState(REMINDER_TYPES[0].title);
  const [lastKm, setLastKm] = useState(currentKm(customer).toLocaleString("tr-TR"));
  const [interval, setInterval_] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await panel<Reminder[]>("reminders.list", { customer_id: customer.id });
    setList(data ?? []);
  }, [customer.id]);
  useEffect(() => { load(); }, [load]);

  async function add() {
    const parsedLast = parseKm(lastKm);
    const parsedInterval = parseKm(interval);
    if (!title.trim() || parsedInterval == null) return setErr("Başlık ve geçerli bir bakım aralığı (KM) gerekli.");
    // next_km generated column: yalnızca last_km ve interval_km gönderilir
    const { error } = await panel("reminders.create", {
      customer_id: customer.id, reminder_type: type, title, last_km: parsedLast ?? 0, interval_km: parsedInterval,
    });
    if (error) return setErr(error);
    setInterval_(""); setErr(null); load();
  }

  return (
    <>
      <Card className="space-y-3">
        <h3 className="font-bold">Yeni Hatırlatıcı</h3>
        <select className={input} value={type} onChange={(e) => { setType(e.target.value); setTitle(REMINDER_TYPES.find((r) => r.type === e.target.value)!.title); }}>
          {REMINDER_TYPES.map((r) => <option key={r.type} value={r.type}>{r.title}</option>)}
        </select>
        <input className={input} placeholder="Başlık" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div><label className={label}>Son bakım KM</label><input className={input} type="text" inputMode="numeric" placeholder="ör. 149.000" value={lastKm} onChange={(e) => setLastKm(e.target.value)} /></div>
        <div><label className={label}>Bakım aralığı (KM)</label><input className={input} type="text" inputMode="numeric" placeholder="ör. 3.000" value={interval} onChange={(e) => setInterval_(e.target.value)} /></div>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button onClick={add} className={btnAmber}>Ekle</button>
      </Card>
      {list.length === 0 ? <Empty>Hatırlatıcı yok.</Empty> : list.map((r) => (
        <Card key={r.id} className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{r.title}</div>
            <div className="text-sm text-muted">Sonraki: {fmtKm(r.next_km)} <span className="text-xs">(her {fmtKm(r.interval_km)})</span></div>
          </div>
          <button className="min-h-[48px]" onClick={async () => { await panel("reminders.update", { id: r.id, patch: { is_active: !r.is_active } }); load(); }}>
            <Badge tone={r.is_active ? "wait" : "ok"}>{r.is_active ? "Aktif" : "Pasif"}</Badge>
          </button>
          <button aria-label="Sil" className="flex h-12 w-12 items-center justify-center text-red-400"
            onClick={async () => { await panel("reminders.delete", { id: r.id }); load(); }}><X className="h-5 w-5" /></button>
        </Card>
      ))}
    </>
  );
}

function LinkPane({ customer, onChange }: { customer: Customer; onChange: (c: Customer) => void }) {
  const [busy, setBusy] = useState(false);
  const token = customer.access_token;
  const msg = token ? `Merhaba ${customer.full_name}, Güven Motor bakım takip linkiniz:\n${memberLink(token)}` : "";

  async function regen() {
    if (!confirm("Eski link çalışmaz hale gelecek. Yeni link üretilsin mi?")) return;
    setBusy(true);
    const { data } = await panel<Customer>("customers.regen_token", { id: customer.id });
    setBusy(false);
    if (data) onChange(data);
  }

  return (
    <Card className="space-y-4">
      <h3 className="font-bold">Giriş Linki</h3>
      {token ? <p className="break-all rounded-xl bg-surface p-3 text-sm text-muted">{memberLink(token)}</p> : <p className="text-sm text-muted">Bu müşteri için link yok.</p>}
      {token && (
        <>
          <a href={waLink(customer.phone, msg)} target="_blank" rel="noreferrer" className={btnWa}><MessageCircle className="h-5 w-5" /> WhatsApp&apos;tan Gönder</a>
          <button className={btnGhost} onClick={() => navigator.clipboard.writeText(memberLink(token))}>Linki Kopyala</button>
        </>
      )}
      <button disabled={busy} onClick={regen} className={btnGhost}>Yeni Link Üret</button>
    </Card>
  );
}
