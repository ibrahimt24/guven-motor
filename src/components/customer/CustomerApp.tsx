"use client";

import {
  AlertTriangle, Camera, Clock, Gauge, History, Home, Loader2, LogOut, Megaphone, MapPin, Pencil, RefreshCw,
  MessageCircle, Package, Phone, User, Wrench, X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { compressImage } from "@/lib/panelApi";
import type { Campaign, Customer, CustomerBundle, MaintenanceLog, Product, ProductCategory, ShopSettings } from "@/lib/types";
import {
  TOKEN_KEY, currentKm, fmtDate, fmtKm, fmtTime, fmtTl, itemText, normLog, parseKm, reminderProgress, sortLogs, STATUS_META, telLink, toBundle, waLink,
} from "@/lib/utils";
import { buildFaultWhatsappUrl } from "@/lib/whatsapp";
import {
  Badge, BottomNav, btnAmber, btnGhost, btnWa, Card, CampaignCard, Empty, input, label, Logo,
  type NavItem, Sheet, Spinner, ThemeToggle,
} from "@/components/ui";

type Tab = "home" | "history" | "campaigns" | "profile";
const NAV: NavItem<Tab>[] = [
  { id: "home", label: "Ana Sayfa", icon: Home },
  { id: "history", label: "Bakım Geçmişi", icon: History },
  { id: "campaigns", label: "Kampanyalar", icon: Megaphone },
  { id: "profile", label: "Profil", icon: User },
];

async function fetchByToken(token: string) {
  const { data, error } = await getSupabase().rpc("get_customer_by_token", { p_token: token });
  const bundle = error ? null : toBundle(data);
  if (bundle) {
    // Yeni bakım alanları (model, yapılan işler, kalan bakiye) için token doğrulayan rotadan tam kayıtları al
    try {
      const r = await fetch("/api/customer/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (r.ok) {
        const j = (await r.json()) as { logs?: MaintenanceLog[] };
        if (Array.isArray(j.logs)) bundle.logs = sortLogs(j.logs.map(normLog));
      }
    } catch {
      // RPC'den gelen kayıtlarla devam et
    }
  }
  return { bundle, error };
}

export default function CustomerApp({ initialToken }: { initialToken?: string }) {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");
  const [bundle, setBundle] = useState<CustomerBundle | null>(null);
  const [shop, setShop] = useState<ShopSettings | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [tab, setTab] = useState<Tab>("home");
  const [sheet, setSheet] = useState<null | "fault" | "history" | "products" | "profile">(null);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!tokenRef.current) return;
    const { bundle: b } = await fetchByToken(tokenRef.current);
    if (b) setBundle(b);
  }, []);

  const enter = useCallback((b: CustomerBundle, token: string) => {
    localStorage.setItem(TOKEN_KEY, token);
    tokenRef.current = token;
    setBundle(b);
    setState("ready");
  }, []);

  // İlk açılış: token → müşteri
  useEffect(() => {
    (async () => {
      const token = initialToken ?? localStorage.getItem(TOKEN_KEY);
      if (!token) return setState("login");
      const { bundle: b } = await fetchByToken(token);
      if (b) return enter(b, token);
      localStorage.removeItem(TOKEN_KEY);
      if (initialToken) setLoginError("Bu bağlantı geçersiz veya yenilenmiş. Telefon ve plaka ile giriş yapabilirsiniz.");
      setState("login");
    })();
  }, [initialToken, enter]);

  // Dükkan + kampanyalar
  useEffect(() => {
    if (state !== "ready") return;
    fetch("/api/public").then((r) => r.json()).then((j) => {
      setShop(j.shop ?? null);
      const active = ((j.campaigns ?? []) as Campaign[])
        .filter((c) => c.is_active !== false)
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .slice(0, 5);
      setCampaigns(active);
    }).catch(() => {});
  }, [state]);

  // Güncel veri: RLS nedeniyle Realtime yok. Uygulama öne gelince + 30 sn'de bir RPC ile yenile.
  const [refreshing, setRefreshing] = useState(false);
  const manualRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);
  const hasBundle = !!bundle;
  useEffect(() => {
    if (!hasBundle) return;
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    const t = setInterval(onVisible, 30000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(t);
    };
  }, [hasBundle, refresh]);

  const [dateGreeting, setDateGreeting] = useState<{ greeting: string; date: string } | null>(null);

  useEffect(() => {
    const now = new Date();
    const h = now.getHours();
    const greeting =
      h >= 5 && h <= 11
        ? "Günaydın"
        : h >= 12 && h <= 17
          ? "İyi günler"
          : h >= 18 && h <= 21
            ? "İyi akşamlar"
            : "İyi geceler";
    const date = now.toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "long",
      weekday: "long",
    });
    setDateGreeting({ greeting, date });
  }, []);

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    tokenRef.current = null;
    setBundle(null);
    setTab("home");
    setState("login");
    if (initialToken) window.history.replaceState(null, "", "/");
  }

  if (state === "loading") return <Spinner />;
  if (state === "login" || !bundle)
    return <LoginForm error={loginError} onLogin={(b, token) => enter(b, token)} />;

  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-line bg-canvas/95 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur">
        <Logo sub="Motosiklet Servis & Bakım" compact />
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <button
            onClick={manualRefresh}
            aria-label="Yenile"
            className="flex items-center justify-center rounded-lg p-1.5 text-muted transition-colors hover:text-ink"
          >
            <RefreshCw className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>

      <main className="pb-nav space-y-4 px-4 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 truncate text-sm font-medium text-ink">
            {dateGreeting ? `${dateGreeting.greeting}, ${bundle.customer.full_name}` : bundle.customer.full_name}
          </div>
          {dateGreeting && (
            <div className="shrink-0 whitespace-nowrap text-xs text-muted">{dateGreeting.date}</div>
          )}
        </div>
        {tab === "home" && (
          <>
            {campaigns.length > 0 && <Slider campaigns={campaigns} />}
            <BikeCard b={bundle} />
            <div className="grid grid-cols-3 gap-3">
              <QuickBox icon={AlertTriangle} text={"Arıza\nBildir"} onClick={() => setSheet("fault")} />
              <QuickBox icon={History} text={"Bakım\nGeçmişi"} onClick={() => setSheet("history")} />
              <QuickBox icon={Package} text={"Aksesuar /\nYedek Parça"} onClick={() => setSheet("products")} />
            </div>
            <CallButton phone={shop?.phone} />
          </>
        )}
        {tab === "history" && <HistoryList b={bundle} />}
        {tab === "campaigns" &&
          (campaigns.length ? (
            <div className="space-y-4">{campaigns.map((c) => <CampaignCard key={c.id} c={c} />)}</div>
          ) : (
            <Empty>Şu an aktif kampanya yok.</Empty>
          ))}
        {tab === "profile" && (
          <>
            <Card className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">Profilim</h3>
                <button
                  type="button"
                  onClick={() => { setProfileMsg(null); setSheet("profile"); }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-accent-amber transition-colors hover:bg-card"
                >
                  <Pencil className="h-3.5 w-3.5" /> Düzenle
                </button>
              </div>
              <Row k="Ad Soyad" v={bundle.customer.full_name} />
              <Row k="Telefon" v={bundle.customer.phone ?? "-"} />
              <Row k="Motosiklet" v={bundle.customer.brand_model ?? "-"} />
              <Row k="Plaka" v={bundle.customer.plate ?? "-"} />
              <Row k="Güncel KM" v={fmtKm(currentKm(bundle.customer))} />
              {profileMsg && <p className="pt-1 text-xs font-medium text-status-ok">{profileMsg}</p>}
            </Card>
            <ShopInfo shop={shop} />
            <CallButton phone={shop?.phone} />
            <button onClick={logout} className={btnGhost}>
              <LogOut className="h-5 w-5" /> Çıkış Yap / Hesap Değiştir
            </button>
          </>
        )}
      </main>

      <BottomNav items={NAV} active={tab} onChange={setTab} />

      {sheet === "fault" && <FaultSheet b={bundle} shop={shop} onClose={() => setSheet(null)} />}
      {sheet === "history" && (
        <Sheet title="Bakım Geçmişi" onClose={() => setSheet(null)}>
          <HistoryList b={bundle} />
        </Sheet>
      )}
      {sheet === "products" && <ProductsSheet onClose={() => setSheet(null)} />}
      {sheet === "profile" && (
        <ProfileEditSheet
          customer={bundle.customer}
          shop={shop}
          onClose={() => setSheet(null)}
          onSaved={(updated) => {
            setBundle((prev) => (prev ? { ...prev, customer: updated } : prev));
            setProfileMsg("Profil bilgileriniz güncellendi ✓");
            setSheet(null);
          }}
        />
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}

function QuickBox({ icon: Icon, text, onClick }: { icon: typeof Home; text: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-card p-2 text-center text-sm font-semibold whitespace-pre-line active:bg-surface">
      <Icon className="h-7 w-7 text-accent-amber" />
      {text}
    </button>
  );
}

function CallButton({ phone }: { phone?: string | null }) {
  if (!phone) return null;
  return (
    <a href={telLink(phone)} className="flex min-h-[64px] w-full items-center justify-center gap-3 rounded-2xl bg-accent-amber text-canvas shadow-lg shadow-accent-amber/20 hover:bg-accent-amber-hover">
      <Phone className="h-6 w-6" />
      <span className="text-left leading-tight">
        <span className="block text-lg font-extrabold">Ustayı Ara</span>
        <span className="block text-xs font-medium">Hızlı Telefon Bağlantısı</span>
      </span>
    </a>
  );
}

function BikeCard({ b }: { b: CustomerBundle }) {
  const p = reminderProgress(b);
  const lastLog = b.logs[0];
  return (
    <Card className="space-y-3 !p-0 overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm font-semibold">
        <Wrench className="h-4 w-4 text-accent-amber" /> Motosikletim & Bakım Bilgisi
      </div>
      <div className="space-y-3 px-4 pb-4">
        <div className="text-xl font-bold">
          {b.customer.brand_model ?? "Motosiklet"} {b.customer.plate && <span className="text-muted">• {b.customer.plate}</span>}
        </div>
        {b.customer.status && <Badge tone={STATUS_META[b.customer.status].tone}>{STATUS_META[b.customer.status].label}</Badge>}
        <div className="flex items-center gap-3 rounded-xl border border-accent-amber/60 bg-accent-amber/10 p-3">
          <Gauge className="h-8 w-8 shrink-0 text-accent-amber" />
          <div>
            <div className="font-bold">Son KM: {fmtKm(currentKm(b.customer))}</div>
            <div className="text-xs text-muted">Son Güncelleme: {fmtDate(lastLog?.service_date ?? b.customer.created_at)}</div>
          </div>
        </div>
        {p ? (
          <div className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">{p.reminder.title}</span>
              {p.remaining === 0 ? (
                <Badge tone="wait">Bakım Bekliyor</Badge>
              ) : (
                <span className="badge-remaining inline-flex rounded-full px-2.5 py-1 text-xs font-semibold">
                  {fmtKm(p.remaining)} kaldı
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-muted">Sonraki bakım: {fmtKm(p.reminder.next_km)}</div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-accent-amber transition-all" style={{ width: `${p.pct}%` }} />
            </div>
          </div>
        ) : (
          <div className="text-sm text-muted">Aktif bakım hatırlatıcısı bulunmuyor.</div>
        )}
      </div>
    </Card>
  );
}

function Slider({ campaigns }: { campaigns: Campaign[] }) {
  const [idx, setIdx] = useState(0);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartX = useRef<number | null>(null);
  const count = campaigns.length;
  const safeIdx = idx >= count ? 0 : idx;

  // Duraklatma ref ile tutulur (state değil): interval her zaman çalışır, duraklatma yalnızca atlamayı engeller.
  const pause = useCallback(() => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    // Güvenlik ağı: mouseleave/touchend hiç gelmezse 6 sn sonra kendiliğinden devam eder.
    resumeTimer.current = setTimeout(() => {
      pausedRef.current = false;
    }, 6000);
  }, []);

  const resume = useCallback(() => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    pausedRef.current = false;
  }, []);

  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => {
      if (pausedRef.current) return;
      setIdx((prev) => (prev + 1) % count);
    }, 4000);
    return () => clearInterval(t);
  }, [count]);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  function goTo(i: number) {
    setIdx(i);
    // Elle geçişten sonra sayacı sıfırlamak için kısa bir duraklama
    pause();
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      pausedRef.current = false;
    }, 4000);
  }

  function onTouchStart(e: React.TouchEvent) {
    pause();
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(e: React.TouchEvent) {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    if (startX != null && endX != null && count > 1) {
      const diff = startX - endX;
      if (Math.abs(diff) > 40) {
        goTo(diff > 0 ? (safeIdx + 1) % count : (safeIdx - 1 + count) % count);
        return;
      }
    }
    resume();
  }

  function onTouchCancel() {
    touchStartX.current = null;
    resume();
  }

  return (
    <section
      onPointerEnter={(e) => e.pointerType === "mouse" && pause()}
      onPointerLeave={(e) => e.pointerType === "mouse" && resume()}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
    >
      <div className="overflow-hidden rounded-2xl">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${safeIdx * 100}%)` }}
        >
          {campaigns.map((c) => (
            <div key={c.id} className="w-full shrink-0">
              <CampaignCard c={c} />
            </div>
          ))}
        </div>
      </div>
      {count > 1 && (
        <div className="mt-2.5 flex justify-center gap-1.5">
          {campaigns.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`${i + 1}. kampanyaya geç`}
              className={`h-1.5 rounded-full transition-all ${
                i === safeIdx ? "w-5 bg-accent-amber" : "w-1.5 bg-muted/40 hover:bg-muted/70"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Tamamen salt okunur bakım geçmişi. */
function HistoryList({ b }: { b: CustomerBundle }) {
  if (!b.logs.length) return <Empty>Henüz bakım kaydı bulunmuyor.</Empty>;
  return (
    <div className="space-y-3">
      {b.logs.map((l) => {
        const balance = Number(l.remaining_balance ?? 0);
        const model = l.motorcycle_model?.trim();
        const work = l.work_done?.trim();
        return (
          <Card key={l.id} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1.5 font-semibold">
                <Clock className="h-4 w-4 text-accent-amber" /> {fmtDate(l.service_date)}
                {l.service_time ? ` · ${fmtTime(l.service_time)}` : ""}
              </span>
              <Badge tone="ok">{fmtKm(l.km)}</Badge>
            </div>
            {model && <div className="text-sm font-medium text-muted">{model}</div>}
            {work && <p className="whitespace-pre-line text-sm leading-relaxed">{work}</p>}
            {l.selected_items.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {l.selected_items.map((it, i) => (
                  <li key={i} className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs">{itemText(it)}</li>
                ))}
              </ul>
            )}
            {l.notes && <p className="rounded-xl bg-surface p-3 text-sm text-muted">Usta notu: {l.notes}</p>}
            {balance > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-accent-amber/60 bg-accent-amber/10 px-3 py-2">
                <span className="text-xs font-semibold text-accent-amber">Kalan Bakiye</span>
                <span className="text-sm font-bold text-accent-amber">{fmtTl(balance)}</span>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function ShopInfo({ shop }: { shop: ShopSettings | null }) {
  if (!shop) return <Empty>Dükkan bilgisi yükleniyor…</Empty>;
  return (
    <Card className="space-y-3">
      <h3 className="font-bold">Dükkan Bilgileri</h3>
      {shop.phone && <Row k="Telefon" v={shop.phone} />}
      {shop.whatsapp && <Row k="WhatsApp" v={shop.whatsapp} />}
      {shop.address && <Row k="Adres" v={shop.address} />}
      {shop.working_hours && <Row k="Çalışma Saatleri" v={shop.working_hours} />}
      {shop.whatsapp && (
        <a href={waLink(shop.whatsapp, "Merhaba usta")} target="_blank" rel="noreferrer" className={btnWa}>
          <MessageCircle className="h-5 w-5" /> WhatsApp
        </a>
      )}
      {shop.maps_url?.trim() && (
        <a
          href={shop.maps_url.trim()}
          target="_blank"
          rel="noopener noreferrer"
          className={btnGhost}
        >
          <MapPin className="h-5 w-5 text-accent-amber" /> Yol Tarifi Al
        </a>
      )}
    </Card>
  );
}

type FaultPhoto = {
  id: string;
  preview: string;
  url: string | null;
  status: "uploading" | "done" | "error";
};

function FaultSheet({ b, shop, onClose }: { b: CustomerBundle; shop: ShopSettings | null; onClose: () => void }) {
  const [photos, setPhotos] = useState<FaultPhoto[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const previewsRef = useRef<string[]>([]);

  useEffect(() => {
    const list = previewsRef.current;
    return () => {
      list.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const shopWhatsapp = (shop?.whatsapp ?? shop?.phone ?? "").trim();

  async function handleFiles(fileList: FileList | null) {
    const selected = Array.from(fileList ?? []);
    if (!selected.length) return;
    setErr(null);

    const token = (localStorage.getItem(TOKEN_KEY) ?? b.customer.access_token ?? "").trim();
    const added: FaultPhoto[] = selected.map((file) => {
      const preview = URL.createObjectURL(file);
      previewsRef.current.push(preview);
      return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, preview, url: null, status: "uploading" };
    });
    setPhotos((prev) => [...prev, ...added]);

    for (let i = 0; i < selected.length; i++) {
      const item = added[i];
      const file = selected[i];
      try {
        const fd = new FormData();
        fd.append("token", token);
        fd.append("file", await compressImage(file));
        const r = await fetch("/api/fault-upload", { method: "POST", body: fd });
        const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!r.ok || !j.url) throw new Error(j.error || "Fotoğraf yüklenemedi.");
        setPhotos((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, url: j.url!, status: "done" } : p)),
        );
      } catch (e) {
        setPhotos((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, status: "error" } : p)),
        );
        setErr("Fotoğraf yüklenemedi: " + (e instanceof Error ? e.message : "Bilinmeyen hata"));
      }
    }
  }

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((p) => p.id !== id);
    });
  }

  const uploading = photos.some((p) => p.status === "uploading");
  const uploadedUrls = photos.filter((p) => p.status === "done" && p.url).map((p) => p.url as string);

  const whatsappUrl = buildFaultWhatsappUrl({
    shopWhatsapp,
    customerName: b.customer.full_name,
    plate: b.customer.plate,
    brandModel: b.customer.brand_model,
    lastKm: currentKm(b.customer),
    description: text,
    imageUrl: uploadedUrls,
  });

  const canSend = Boolean(shopWhatsapp) && !uploading && (Boolean(text.trim()) || uploadedUrls.length > 0);

  return (
    <Sheet title="Arıza Bildir" onClose={onClose}>
      <div>
        <label className={label}>Arıza açıklaması</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          className={`${input} py-3`}
          placeholder="Ne oluyor? (ses, titreşim, yağ kaçağı…)"
        />
      </div>
      <div>
        <label className={`${btnGhost} cursor-pointer`}>
          <Camera className="h-5 w-5 text-accent-amber" /> Fotoğraf Ekle / Çek
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {photos.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((p) => (
              <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt="" className="h-full w-full object-cover" />
                {p.status === "uploading" && (
                  <div className="absolute inset-0 flex items-center justify-center bg-canvas/70">
                    <Loader2 className="h-6 w-6 animate-spin text-accent-amber" />
                  </div>
                )}
                {p.status === "error" && (
                  <div className="absolute inset-0 flex items-center justify-center bg-red-950/75 px-1 text-center text-[11px] font-semibold text-red-200">
                    Yüklenemedi
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removePhoto(p.id)}
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-canvas/80"
                  aria-label="Kaldır"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
      {!shopWhatsapp && (
        <p className="text-sm text-amber-400">Dükkan WhatsApp numarası henüz tanımlanmamış.</p>
      )}
      {uploading ? (
        <button
          type="button"
          disabled
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600/60 px-4 text-base font-semibold text-white opacity-75"
        >
          <Loader2 className="h-5 w-5 animate-spin" /> Yükleniyor...
        </button>
      ) : (
        <a
          href={canSend ? whatsappUrl : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!canSend}
          className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-base font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99] ${
            !canSend ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <MessageCircle className="h-5 w-5" /> WhatsApp&apos;tan Ustaya Gönder
        </a>
      )}
    </Sheet>
  );
}

function LoginForm({ error, onLogin }: { error: string | null; onLogin: (b: CustomerBundle, token: string) => void }) {
  const [phone, setPhone] = useState("");
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(error);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const ph = phone.replace(/\D/g, "");
    const pl = plate.replace(/\s/g, "").toUpperCase();
    const sb = getSupabase();
    const { data: token } = await sb.rpc("get_customer_by_phone_and_plate", { p_phone: ph, p_plate: pl });
    let bundle: CustomerBundle | null = null;
    if (typeof token === "string" && token) bundle = (await fetchByToken(token)).bundle;
    setBusy(false);
    if (!bundle) return setErr("Kayıt bulunamadı. Telefon ve plakayı kontrol edin.");
    onLogin(bundle, token as string);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-5">
      <div className="flex justify-center"><Logo sub="Motosiklet Servis & Bakım" /></div>
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-card p-5">
        <h1 className="text-xl font-bold">Giriş Yap</h1>
        <p className="text-sm text-muted">Telefon numaranız ve motosiklet plakanızla bakım geçmişinize ulaşın.</p>
        <div>
          <label className={label}>Telefon Numarası</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="05xx xxx xx xx" className={input} required />
        </div>
        <div>
          <label className={label}>Plaka</label>
          <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="34 ABC 123" className={`${input} uppercase`} required />
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button disabled={busy} className={btnAmber}>{busy ? "Kontrol ediliyor…" : "Giriş Yap"}</button>
      </form>
    </div>
  );
}

function ProfileEditSheet({
  customer,
  onClose,
  onSaved,
}: {
  customer: Customer;
  shop: ShopSettings | null;
  onClose: () => void;
  onSaved: (updated: Customer) => void;
}) {
  const [fullName, setFullName] = useState(customer.full_name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [brandModel, setBrandModel] = useState(customer.brand_model ?? "");
  const [plate, setPlate] = useState(customer.plate ?? "");
  const [lastKm, setLastKm] = useState(currentKm(customer).toLocaleString("tr-TR"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return setErr("Ad Soyad boş bırakılamaz.");
    if (!phone.trim()) return setErr("Telefon numarası boş bırakılamaz.");
    if (!plate.replace(/\s+/g, "").trim()) return setErr("Plaka boş bırakılamaz.");
    const parsedKm = parseKm(lastKm);
    if (lastKm.trim() && parsedKm == null) return setErr("Geçerli bir Güncel KM girin (ör. 149.000).");

    setBusy(true);
    setErr(null);
    try {
      const token = localStorage.getItem(TOKEN_KEY) ?? customer.access_token ?? "";
      const r = await fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          full_name: fullName.trim(),
          phone: phone.trim(),
          brand_model: brandModel.trim(),
          plate: plate.replace(/\s+/g, "").toUpperCase(),
          last_km: parsedKm,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { customer?: Customer; error?: string };
      if (!r.ok || !j.customer) {
        setErr(j.error || "Profil güncellenemedi.");
        setBusy(false);
        return;
      }
      onSaved(j.customer);
    } catch {
      setErr("Bağlantı hatası oluştu.");
      setBusy(false);
    }
  }

  return (
    <Sheet title="Profili Düzenle" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className={label}>Ad Soyad</label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={input}
            placeholder="Adınız Soyadınız"
          />
        </div>
        <div>
          <label className={label}>Telefon</label>
          <input
            required
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={input}
            placeholder="05xx xxx xx xx"
          />
        </div>
        <div>
          <label className={label}>Motosiklet Marka / Model</label>
          <input
            value={brandModel}
            onChange={(e) => setBrandModel(e.target.value)}
            className={input}
            placeholder="ör. Honda PCX 125"
          />
        </div>
        <div>
          <label className={label}>Plaka</label>
          <input
            required
            value={plate}
            onChange={(e) => setPlate(e.target.value)}
            className={`${input} uppercase`}
            placeholder="34 ABC 123"
          />
          <p className="mt-1.5 text-xs text-muted">
            Giriş yaparken yeni plakanızı kullanacaksınız.
          </p>
        </div>
        <div>
          <label className={label}>Güncel KM</label>
          <input
            type="text"
            inputMode="numeric"
            value={lastKm}
            onChange={(e) => setLastKm(e.target.value)}
            className={input}
            placeholder="ör. 149.000"
          />
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button type="submit" disabled={busy} className={btnAmber}>
          {busy && <Loader2 className="h-5 w-5 animate-spin" />}
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </form>
    </Sheet>
  );
}

const PRODUCT_FILTERS: { id: "all" | ProductCategory; label: string }[] = [
  { id: "all", label: "Tümü" },
  { id: "accessory", label: "Aksesuar" },
  { id: "spare_part", label: "Yedek Parça" },
];

function ProductsSheet({ onClose }: { onClose: () => void }) {
  const [filter, setFilter] = useState<"all" | ProductCategory>("all");
  const [items, setItems] = useState<Product[] | null>(null);

  useEffect(() => {
    let active = true;
    setItems(null);
    const url = filter === "all" ? "/api/products" : `/api/products?category=${filter}`;
    fetch(url)
      .then((r) => r.json())
      .then((j) => {
        if (active) setItems((j.products ?? []) as Product[]);
      })
      .catch(() => {
        if (active) setItems([]);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  return (
    <Sheet title="Aksesuar / Yedek Parça" onClose={onClose}>
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface p-1">
        {PRODUCT_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`min-h-[42px] rounded-xl px-2 text-xs font-semibold transition-colors sm:text-sm ${
              filter === f.id ? "bg-accent-amber text-canvas" : "text-muted hover:text-ink"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {items === null ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Empty>Bu kategoride henüz ürün bulunmuyor.</Empty>
      ) : (
        <div className="space-y-4">
          {items.map((p) => (
            <ProductCardView key={p.id} p={p} />
          ))}
        </div>
      )}
    </Sheet>
  );
}

function ProductCardView({ p }: { p: Product }) {
  const [idx, setIdx] = useState(0);
  const imgs = (p.images ?? []).filter(Boolean).slice(0, 3);

  return (
    <Card className="overflow-hidden !p-0">
      {imgs.length > 0 && (
        <div className="relative bg-surface">
          <div
            onScroll={(e) => {
              const el = e.currentTarget;
              if (el.clientWidth > 0) setIdx(Math.round(el.scrollLeft / el.clientWidth));
            }}
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
          >
            {imgs.map((url, i) => (
              <div key={url + i} className="aspect-[4/3] w-full shrink-0 snap-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`${p.title} ${i + 1}`} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
          {imgs.length > 1 && (
            <div className="absolute bottom-2.5 left-0 right-0 flex justify-center gap-1.5">
              {imgs.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i === idx ? "w-5 bg-accent-amber" : "w-1.5 bg-white/60"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <Badge tone={p.category === "accessory" ? "info" : "wait"}>
              {p.category === "accessory" ? "Aksesuar" : "Yedek Parça"}
            </Badge>
            <h3 className="text-base font-bold leading-snug">{p.title}</h3>
          </div>
          <div className="shrink-0 rounded-xl border border-accent-amber/50 bg-accent-amber/10 px-3 py-1.5 text-sm font-extrabold text-accent-amber">
            {fmtTl(p.price)}
          </div>
        </div>
        {p.description && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{p.description}</p>
        )}
      </div>
    </Card>
  );
}
