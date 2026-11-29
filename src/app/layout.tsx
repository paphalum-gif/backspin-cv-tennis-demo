import type { Metadata } from "next";
import "./globals.css";
import { getLang } from "@/lib/lang";

export const metadata: Metadata = {
  title: "Backspin",
  description: "Backspin tennis tournament registration",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={await getLang()}>
      <body>{children}</body>
    </html>
  );
}
