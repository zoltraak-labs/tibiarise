import type { Metadata } from "next";
import "../globals.css";

export const metadata: Metadata = {
  title: "Offline | tibiarise",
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
      <body className="min-h-screen bg-paper text-ink antialiased selection:bg-brand selection:text-[#0d0e10]">
        {children}
      </body>
    </html>
  );
}
