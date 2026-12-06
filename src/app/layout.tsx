import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import { EstruturaAplicacao } from "@/presentation/components/EstruturaAplicacao";
export const metadata: Metadata = { title: "Restaurante do Chef — PDV", description: "Controle local de comandas e pagamentos com confirmação manual" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body><Suspense fallback={<p role="status">Carregando o sistema…</p>}><EstruturaAplicacao>{children}</EstruturaAplicacao></Suspense></body></html>;
}
