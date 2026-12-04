"use client";
import { useEffect, useState } from "react";
import { listarEventosComandasAction } from "@/actions/comandas";
export function FeedNotificacoes() {
  const [eventos, setEventos] = useState<Awaited<ReturnType<typeof listarEventosComandasAction>>>([]);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let ativo = true, carregando = false;
    const atualizar = async () => {
      if (carregando) return; carregando = true;
      try { const lista = await listarEventosComandasAction(); if (ativo) { setEventos(lista); setErro(false); } }
      catch { if (ativo) setErro(true); } finally { carregando = false; }
    };
    void atualizar(); const intervalo = setInterval(atualizar, 3000);
    return () => { ativo = false; clearInterval(intervalo); };
  }, []);
  return <section className="bg-white rounded-xl p-3 space-y-2"><h2 className="font-bold">Histórico recente</h2>
    {erro && <p role="status">Histórico temporariamente indisponível.</p>}
    <ol className="max-h-72 overflow-y-auto">{eventos.map(evento => {
      let dados: { codigo?: string; produto?: string; quantidade?: number; autor?: string; responsavel?: string; mesaId?: number } = {};
      try { dados = JSON.parse(evento.detalhes); } catch { /* Eventos anteriores à atualização. */ }
      return <li key={evento.id} className={evento.acao === "CANCELAMENTO_ITEM" ? "bg-red-100 text-red-950 border-l-4 border-red-600 p-2" : "border-b p-2"}>
        <strong>{evento.acao.replaceAll("_", " ")}</strong> — {dados.quantidade} {dados.produto} · {dados.codigo} · {dados.responsavel} · {dados.autor}
        <time className="block">{new Date(evento.criadoEm).toLocaleString("pt-BR")}</time>
      </li>;
    })}</ol></section>;
}
