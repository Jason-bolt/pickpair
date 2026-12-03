import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@/components/analytics";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "PickPair";

const description =
  "Free Secret Santa generator for families, offices and churches. Set households and exclusions, draw names fairly, and send everyone a private link to see who they're buying for.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  applicationName: appName,
  title: { default: `${appName}: free Secret Santa name draw`, template: `%s · ${appName}` },
  description,
  keywords: ["Secret Santa", "Secret Santa generator", "gift exchange", "name draw", "Kris Kringle", "office gift exchange", "family Secret Santa"],
  openGraph: { type: "website", siteName: appName, locale: "en", title: `${appName}: free Secret Santa name draw`, description },
  twitter: { card: "summary_large_image", title: `${appName}: free Secret Santa name draw`, description },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
