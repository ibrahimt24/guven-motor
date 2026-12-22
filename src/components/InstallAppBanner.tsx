"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InstallAppBanner() {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;

    if (isStandalone) return;
    setVisible(true);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!visible || dismissed) return null;

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (outcome === "accepted") {
        setVisible(false);
      }
      return;
    }
    setShowIosGuide((prev) => !prev);
  }

  return (
    <div className="border-b border-line bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Download className="h-4 w-4 shrink-0 text-accent-amber" />
          <span className="truncate text-xs font-medium text-ink">
            Güven Motor&apos;u Ana Ekrana Ekle
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleInstall}
            className="min-h-[32px] rounded-lg bg-accent-amber px-3 text-xs font-bold text-[#0b1220] transition-colors hover:bg-accent-amber-hover"
          >
            Yükle
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Kapat"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {showIosGuide && (
        <div className="border-t border-line/70 bg-surface px-4 py-2">
          <p className="mx-auto flex max-w-lg items-center justify-center gap-1.5 text-center text-xs text-muted">
            <Share className="h-3.5 w-3.5 shrink-0 text-accent-amber" />
            <span>
              Paylaş (↑) simgesine dokun → <strong className="text-ink">&quot;Ana Ekrana Ekle&quot;</strong>&apos;yi seç
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
