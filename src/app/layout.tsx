import type { Metadata } from "next";
import "./globals.css";
import { getLang } from "@/lib/i18n/server";
import { LangProvider } from "@/lib/i18n/client";
import { PageViewLogger } from "@/components/page-view-logger";

export const metadata: Metadata = {
  title: "Ankada · Marks Insights",
  description: "Question-level marks analysis and diagnostic reports for schools in Nepal",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  return (
    <html lang={lang === "ne" ? "ne" : "en"} className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans"><LangProvider lang={lang}>{children}</LangProvider><PageViewLogger /></body>
    </html>
  );
}
