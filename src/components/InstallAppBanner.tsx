"use client";

import { Download, Share, Smartphone, X } from "lucide-react";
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
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;

    if (isStandalone) return;

    const ua = nav.userAgent || "";
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !("MSStream" in window);
    setIsIos(iosDevice);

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

    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const openModal = () => setVisible(true);

    if (document.documentElement.dataset.splash === "1") {
      window.addEventListener("guven-splash-done", openModal, { once: true });
      fallbackTimer = setTimeout(openModal, 1800);
    } else {
      openModal();
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("guven-splash-done", openModal);
      if (fallbackTimer) clearTimeout(fallbackTimer);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setDismissed(true)}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-line bg-card p-5 text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Kapat"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-amber/15 text-accent-amber">
            <Smartphone className="h-6 w-6" />
          </div>
          <h2 id="install-modal-title" className="text-lg font-bold">
            Güven Motor&apos;u Yükle
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Bakım geçmişinize ve arıza bildirimine ana ekranınızdan tek dokunuşla ulaşın.
          </p>
        </div>

        {(showIosGuide || (isIos && !deferredPrompt)) && (
          <div className="mt-4 rounded-xl border border-line bg-surface p-3 text-center">
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
              <Share className="h-4 w-4 shrink-0 text-accent-amber" />
              <span>
                Paylaş (↑) → <strong className="text-ink">&quot;Ana Ekrana Ekle&quot;</strong>
              </span>
            </p>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {(!isIos || deferredPrompt) && (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-accent-amber px-4 text-base font-bold text-[#0b1220] transition-colors hover:bg-accent-amber-hover"
            >
              <Download className="h-5 w-5" /> Yükle
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            Şimdi Değil
          </button>
        </div>
      </div>
    </div>
  );
}
