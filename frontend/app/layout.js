import { Suspense } from "react";
import { Bricolage_Grotesque, Instrument_Sans, Noto_Sans_Sinhala, Noto_Sans_Tamil } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { DonateProvider } from "@/components/DonateProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { themeScript } from "@/lib/theme";
import PwaRegister from "@/components/PwaRegister";
import "./globals.css";
import AfterLoginReturn from "@/components/AfterLoginReturn";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });
const sinhala = Noto_Sans_Sinhala({ subsets: ["sinhala"], weight: ["400", "600"], variable: "--font-sinhala" });
// Tamil letters show as boxes on phones without a Tamil font, so we ship our own
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--font-tamil" });

export const metadata = {
  applicationName: "MedFund",
  appleWebApp: { capable: true, title: "MedFund", statusBarStyle: "default" },
  title: "MedFund Sri Lanka — Verified medical fundraising",
  description: "Help verified patients in Sri Lanka get the treatment they can't afford alone.",
};

export const viewport = {
  themeColor: "#186692",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning className={`${display.variable} ${body.variable} ${sinhala.variable} ${tamil.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <DonateProvider>
                {/* Header reads the URL, which pages like /pharmacies/[id] only know at runtime */}
                <Suspense fallback={<header><div className="wrap nav" /></header>}>
                  <Header />
                </Suspense>
                <main>{children}</main>
                <Footer />
                          <PwaRegister />
                          <Suspense fallback={null}><AfterLoginReturn /></Suspense>
              </DonateProvider>
            </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}