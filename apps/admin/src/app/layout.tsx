import type { Metadata } from "next";

import { AdminShell } from "@/components/AdminShell";

import "./globals.css";

export const metadata: Metadata = {
  title: "Mashq · админка",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru">
      <body>
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
