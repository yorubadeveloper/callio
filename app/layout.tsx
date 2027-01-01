import type { Metadata, Viewport } from "next";
import { Figtree, Hanken_Grotesk, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { SessionProvider } from "@/components/providers/session-provider";
import { PricingProvider } from "@/components/providers/pricing-provider";
import { livePrices } from "@/lib/server/prices";
import { Toaster } from "@/components/ui/sonner";
import { Analytics } from "@/components/analytics/analytics";
import { Crashes } from "@/components/analytics/crashes";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { appLanguage, tr } from "@/lib/i18n";
import { textsVersion } from "@/lib/server/texts";

const figtree = Figtree({
  subsets: ["latin"],
  display: "swap",
});

const instrument = Instrument_Sans({
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-instrument",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-hanken",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains",
});

const title = () => tr("Callio · Agents that pick up the phone");
const description = () =>
  tr("Personal AI voice agents with names, voices and memory. They call you with what matters, answer when you call, and get things done for you. Free to start.");

// CSS width, height and pixel ratio of the iPhones with a launch screen in public/splash.
const SPLASH: [number, number, number][] = [
  [440, 956, 3],
  [402, 874, 3],
  [430, 932, 3],
  [393, 852, 3],
  [428, 926, 3],
  [390, 844, 3],
  [375, 812, 3],
  [414, 896, 3],
  [414, 896, 2],
  [375, 667, 2],
];

export const metadata: Metadata = {
  metadataBase: new URL("https://callio.site"),
  title: {
    get default() { return title(); },
    template: "%s · Callio",
  },
  get description() { return description(); },
  applicationName: "Callio",
  keywords: [
    "AI voice assistant",
    "AI phone call assistant",
    "personal AI agent",
    "AI that calls you",
    "daily briefing",
    "AI reminders",
    "voice AI",
    "AI accountability partner",
    "AI calls elderly parents",
  ],
  category: "productivity",
  openGraph: {
    type: "website",
    siteName: "Callio",
    get title() { return title(); },
    get description() { return description(); },
    url: "https://callio.site",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    get title() { return title(); },
    get description() { return description(); },
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
  appleWebApp: {
    capable: true,
    title: "Callio",
    statusBarStyle: "default",
    // iPhone launch screens: the logo on Callio's background instead of a white flash.
    startupImage: SPLASH.map(([w, h, dpr]) => ({
      url: `/splash/${w * dpr}x${h * dpr}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
    })),
  },
  icons: { apple: "/brand/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  // Edge to edge on notched phones; layouts pad with env(safe-area-inset-*).
  viewportFit: "cover",
  // The on-screen keyboard shrinks the layout (Chrome on Android), so the chat composer stays above it.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3F2EE" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reading the request keeps every page rendered per visitor, in their language.
  await headers();
  const language = appLanguage();
  const prices = await livePrices();
  return (
    <html
      lang={language}
      suppressHydrationWarning
      className={`${instrument.variable} ${hanken.variable} ${jetbrains.variable}`}
    >
      {language !== "en" && (
        <head>
          {/* Not async: the page's texts must be there before React starts. */}
          {/* eslint-disable-next-line @next/next/no-sync-scripts */}
          <script src={`/i18n/${language}.js?v=${textsVersion(language)}`} />
        </head>
      )}
      <body className={`${figtree.className} antialiased`}>
        <SessionProvider>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <PricingProvider live={prices}>{children}</PricingProvider>
            <Toaster />
            <Analytics />
            <Crashes />
            <RegisterServiceWorker />
          </ThemeProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
