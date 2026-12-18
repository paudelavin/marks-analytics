import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ankada · Marks Insights",
  description: "Question-level marks analysis and diagnostic reports for schools in Nepal",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
