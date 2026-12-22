import type { Metadata, Viewport } from "next";
import InstallAppBanner from "@/components/InstallAppBanner";
import SplashScreen from "@/components/SplashScreen";
import "./globals.css";

export const metadata: Metadata = {
  title: "Güven Motor",
  description: "Güven Motor — Motosiklet servis & bakım takibi",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "Güven Motor",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b111e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preload" as="image" href="/images/splash-screen.jpg" />
        <link rel="apple-touch-startup-image" href="/images/splash-screen.jpg" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("guven_motor_theme")==="light"){document.documentElement.setAttribute("data-theme","light")}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full bg-canvas text-ink">
        <SplashScreen />
        <InstallAppBanner />
        {children}
      </body>
    </html>
  );
}

