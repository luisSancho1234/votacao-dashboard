import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Votação ao Vivo",
  description: "Placar de votação ao vivo para telão de evento",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="bg-bg text-white min-h-screen">{children}</body>
    </html>
  );
}
