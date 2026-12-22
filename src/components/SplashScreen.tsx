"use client";

import { useEffect, useState } from "react";

const SPLASH_KEY = "guven_motor_splash_shown";

export default function SplashScreen() {
  const [mounted, setMounted] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // sessionStorage erişilemezse yine de bir kez göster
    }

    setMounted(true);
    const fadeTimer = setTimeout(() => setFading(true), 1300);
    const removeTimer = setTimeout(() => setMounted(false), 1650);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#0b111e] transition-opacity duration-300 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/splash-screen.jpg"
        alt="Güven Motor"
        className="h-full w-full object-contain object-center"
      />
      <div className="absolute bottom-12 left-0 right-0 mx-auto flex w-full max-w-xs flex-col items-center gap-2.5 px-6">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div className="animate-splash-progress h-full rounded-full bg-accent-amber" />
        </div>
        <span className="text-xs font-medium tracking-wide text-slate-200">Yükleniyor...</span>
      </div>
    </div>
  );
}
