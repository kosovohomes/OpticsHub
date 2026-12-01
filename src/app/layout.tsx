import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { getI18n } from "@/lib/i18n";
import { LanguageProvider } from "@/lib/i18n/provider";

export const metadata: Metadata = {
  title: "OpticsHub Jordan — Multi-Tenant Eyewear Marketplace",
  description:
    "B2C eyewear marketplace + B2B wholesale platform for Jordan's optical industry. Multi-tenant, bilingual (Arabic/English), built with Next.js and Prisma.",
  icons: { icon: "/logo.svg" },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale, dir } = await getI18n();
  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground min-h-screen flex flex-col">
        <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>
        <Toaster position={dir === "rtl" ? "top-left" : "top-right"} richColors />
      </body>
    </html>
  );
}
