import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Restaurante Bessa — PDV", description: "Controle local de comandas e pagamentos com confirmação manual" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
