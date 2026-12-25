"use client";

import { Lock, Megaphone, MessageSquare, Package, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { BottomNav, btnAmber, input, Logo, type NavItem, Spinner, ThemeToggle } from "@/components/ui";
import CustomersTab from "./CustomersTab";
import NewCustomerTab from "./NewCustomerTab";
import ProductsTab from "./ProductsTab";
import CampaignsTab from "./CampaignsTab";
import SettingsTab from "./SettingsTab";

type Tab = "customers" | "new" | "products" | "campaigns" | "settings";
const NAV: NavItem<Tab>[] = [
  { id: "customers", label: "Müşteriler", icon: Users },
  { id: "new", label: "Yeni Kayıt", icon: UserPlus },
  { id: "products", label: "Ürünler", icon: Package },
  { id: "campaigns", label: "Kampanya", icon: Megaphone },
  { id: "settings", label: "Ayarlar", icon: MessageSquare },
];

export default function PanelApp() {
  const [auth, setAuth] = useState<"loading" | "out" | "in">("loading");
  const [tab, setTab] = useState<Tab>("customers");

  useEffect(() => {
    fetch("/api/panel/session").then((r) => r.json()).then((j) => setAuth(j.ok ? "in" : "out")).catch(() => setAuth("out"));
  }, []);

  if (auth === "loading") return <Spinner />;
  if (auth === "out") return <PinGate onOk={() => setAuth("in")} />;

  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-canvas/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <Logo sub="Usta Paneli" />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button
            className="min-h-[48px] rounded-xl px-3 text-sm text-muted"
            onClick={() => fetch("/api/panel/session", { method: "DELETE" }).then(() => setAuth("out"))}
          >
            Çıkış
          </button>
        </div>
      </header>
      <main className="pb-nav px-4 pt-4">
        {tab === "customers" && <CustomersTab />}
        {tab === "new" && <NewCustomerTab />}
        {tab === "products" && <ProductsTab />}
        {tab === "campaigns" && <CampaignsTab />}
        {tab === "settings" && <SettingsTab />}
      </main>
      <BottomNav items={NAV} active={tab} onChange={setTab} />
    </div>
  );
}

function PinGate({ onOk }: { onOk: () => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await fetch("/api/panel/session", { method: "POST", body: JSON.stringify({ pin }) });
    setBusy(false);
    if (r.ok) onOk();
    else setErr(true);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-5">
      <div className="flex justify-center"><Logo sub="Usta Paneli" /></div>
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-card p-5">
        <div className="flex items-center gap-2 text-lg font-bold"><Lock className="h-5 w-5 text-accent-amber" /> PIN Girin</div>
        <input
          type="password" inputMode="numeric" autoFocus value={pin}
          onChange={(e) => { setPin(e.target.value); setErr(false); }}
          className={`${input} text-center text-2xl tracking-[0.5em]`} placeholder="••••"
        />
        {err && <p className="text-sm text-red-400">PIN hatalı.</p>}
        <button disabled={busy || !pin} className={btnAmber}>Giriş</button>
      </form>
    </div>
  );
}
