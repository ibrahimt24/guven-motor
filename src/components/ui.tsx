"use client";

import { Bike, Moon, Sun, X, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Campaign } from "@/lib/types";

export const btn =
  "inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold transition-colors active:scale-[0.99] disabled:opacity-50";
export const btnAmber = `${btn} bg-accent-amber text-canvas hover:bg-accent-amber-hover`;
export const btnWa = `${btn} bg-accent-whatsapp text-white hover:bg-accent-whatsapp-hover`;
export const btnGhost = `${btn} border border-line bg-surface text-ink hover:bg-card`;
export const input =
  "min-h-[48px] w-full rounded-xl border border-line bg-surface px-4 text-ink placeholder:text-muted focus:border-accent-amber focus:outline-none";
export const label = "mb-1.5 block text-sm font-medium text-muted";

export function Logo({ sub, compact = false }: { sub?: string; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Bike className={`${compact ? "h-7 w-7" : "h-9 w-9"} shrink-0 text-accent-amber`} strokeWidth={1.8} />
      <div className="min-w-0 leading-tight">
        <div
          className={
            compact
              ? "whitespace-nowrap text-sm font-bold uppercase tracking-wide sm:text-base"
              : "text-lg font-extrabold uppercase tracking-wide"
          }
        >
          Güven Motor
        </div>
        {sub && (
          <div className={compact ? "hidden text-xs text-muted sm:block" : "text-xs text-muted"}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</div>;
}

export function Badge({ tone, children }: { tone: "ok" | "info" | "wait"; children: ReactNode }) {
  const c = {
    ok: "bg-status-ok/15 text-status-ok",
    info: "bg-status-info/15 text-status-info",
    wait: "bg-status-wait/15 text-status-wait",
  }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${c}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">{children}</div>;
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent-amber" />
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-canvas">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <h2 className="text-lg font-bold">{title}</h2>
        <button onClick={onClose} aria-label="Kapat" className="flex h-12 w-12 items-center justify-center rounded-xl bg-card">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4 safe-bottom">{children}</div>
    </div>
  );
}

export type NavItem<T extends string> = { id: T; label: string; icon: LucideIcon };

export function BottomNav<T extends string>({
  items,
  active,
  onChange,
}: {
  items: NavItem<T>[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-line bg-canvas/95 backdrop-blur safe-bottom">
      <div className={`mx-auto grid max-w-lg ${items.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
        {items.map(({ id, label: l, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-medium leading-tight sm:text-[11px] ${
              active === id ? "text-accent-amber" : "text-muted"
            }`}
          >
            <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
            <span className="truncate max-w-full">{l}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

export function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    setLight(document.documentElement.getAttribute("data-theme") === "light");
  }, []);

  function toggle() {
    const next = !light;
    setLight(next);
    if (next) {
      document.documentElement.setAttribute("data-theme", "light");
      localStorage.setItem("guven_motor_theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("guven_motor_theme", "dark");
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? "Koyu temaya geç" : "Açık temaya geç"}
      title={light ? "Koyu tema" : "Açık tema"}
      className="flex shrink-0 items-center justify-center rounded-lg p-1.5 text-muted transition-colors hover:text-ink"
    >
      {light ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
    </button>
  );
}

/** Kampanya kartı — müşteri slider'ı ve panel önizlemesi ortak kullanır. */
export function CampaignCard({ c }: { c: Pick<Campaign, "title" | "description" | "badge_text" | "image_url"> }) {
  return (
    <div className="relative h-48 overflow-hidden rounded-2xl border border-line bg-card">
      {c.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.image_url} alt={c.title} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-accent-amber/30 to-surface" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220]/95 via-[#0b1220]/30 to-transparent" />
      {c.badge_text?.trim() && (
        <span className="absolute left-3 top-3 rounded-lg bg-accent-amber px-3 py-1.5 text-sm font-extrabold text-[#0b1220] shadow-lg">
          {c.badge_text.trim()}
        </span>
      )}
      <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
        <div className="text-lg font-bold leading-snug">{c.title || "Kampanya başlığı"}</div>
        {c.description && <div className="mt-0.5 line-clamp-2 text-sm text-slate-200">{c.description}</div>}
      </div>
    </div>
  );
}
