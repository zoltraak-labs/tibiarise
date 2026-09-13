import type { Metadata } from "next";
import "../globals.css";

export const metadata: Metadata = {
  title: "Offline | TibiaRise",
  description: "Você está sem conexão com a internet.",
  robots: { index: false, follow: false },
};

export default function OfflineLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt" className="dark">
      <body className="min-h-screen bg-[#16120e] text-[#f0ede8] antialiased selection:bg-[#4a6741] selection:text-white">
        {children}
      </body>
    </html>
  );
}
