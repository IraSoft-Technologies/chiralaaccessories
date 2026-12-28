import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  title: {
    default: "Chirala Accessories | Premium Retail, Flash Sales & Member Savings",
    template: "%s | Chirala Accessories",
  },
  description:
    "Shop curated handbags, leather belts, pure desi cow ghee, toys, jewellery, keychains & home essentials from Chirala Accessories, Andhra Pradesh. Regular & Member pricing with nationwide delivery and WhatsApp ordering.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/favicon-128.png",
    apple: "/icons/apple-touch-icon.png",
    shortcut: "/icons/favicon-128.png",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Chirala Accessories",
    title: "Chirala Accessories | Premium Retail, Flash Sales & Member Savings",
    description:
      "Hand-picked fashion accessories, pure desi ghee, toys & home goods with local Chirala delivery and nationwide shipping across India.",
    images: ["/images/hero-banner.jpg"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#142B4A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${playfairDisplay.variable}`}
    >
      <body className="min-h-screen bg-white text-[#202936] antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
