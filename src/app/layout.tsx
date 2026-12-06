import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import { I18nProvider } from "@/lib/i18n/client";
import { KeyboardDismiss } from "@/components/common/keyboard-dismiss";
import "./globals.css";

const inter = localFont({
  src: "./fonts/InterVariable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Tonia", template: "%s · Tonia" },
  description: "Tonia · Allenamento & Alimentazione",
  applicationName: "Tonia",
  appleWebApp: { capable: true, title: "Tonia", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f8faf8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${inter.variable} h-full`}>
      <body className="min-h-full">
        <I18nProvider locale="it">
          {children}
          <Toaster />
          <KeyboardDismiss />
        </I18nProvider>
      </body>
    </html>
  );
}
