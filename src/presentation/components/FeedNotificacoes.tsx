"use client";
import { useEffect, useState } from "react";
import { listarEventosComandasAction } from "@/actions/comandas";
interface DetalhesEvento { codigo?: string; produto?: string; quantidade?: number; autor?: string; responsavel?: string }
const titulos: Record<string, string> = { INCLUSAO_ITEM: "Item adicionado", CANCELAMENTO_ITEM: "Item cancelado", ENTREGA_ITEM: "Item entregue", ABERTURA_COMANDA: "Comanda aberta" };
export function FeedNotificacoes() {
  const [eventos, setEventos] = useState<Awaited<ReturnType<typeof listarEventosComandasAction>>>([]);
  const [erro, setErro] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const [mostrarAnteriores, setMostrarAnteriores] = useState(false);
  useEffect(() => {
    let ativo = true, carregando = false;
    const atualizar = async () => {
      if (carregando) return; carregando = true;
      try {
        const lista = await listarEventosComandasAction();
        if (ativo) { setEventos(lista); setAgora(Date.now()); setErro(false); }
      } catch { if (ativo) setErro(true); }
      finally { carregando = false; }
    };
    void atualizar(); const intervalo = setInterval(atualizar, 3000);
    return () => { ativo = false; clearInterval(intervalo); };
  }, []);
  const visiveis = mostrarAnteriores ? eventos : eventos.filter(evento => new Date(evento.criadoEm).getTime() >= agora - 30 * 60 * 1000);
  return <section className="historico-painel bg-white rounded-xl p-3 space-y-2">
    <div className="cabecalho-historico"><h2 className="font-bold">{mostrarAnteriores ? "Últimos 50 registros" : "Histórico · últimos 30 minutos"}</h2><button type="button" onClick={() => setMostrarAnteriores(!mostrarAnteriores)}>{mostrarAnteriores ? "Só recentes" : "Ver anteriores"}</button></div>
    {erro && <p role="status">Histórico temporariamente indisponível.</p>}
    {!visiveis.length && !erro && <p className="historico-vazio">Nenhum evento recente. Os registros anteriores continuam preservados.</p>}
    {visiveis.length > 0 && <ol>{visiveis.map(evento => {
      let dados: DetalhesEvento | null = null;
      try { const valor = JSON.parse(evento.detalhes); if (valor && typeof valor === "object" && !Array.isArray(valor)) dados = valor; } catch { /* Registros antigos são texto. */ }
      const cancelamentoRecente = evento.acao === "CANCELAMENTO_ITEM" && new Date(evento.criadoEm).getTime() >= agora - 5 * 60 * 1000;
      const descricao = dados ? [dados.quantidade && dados.produto ? dados.quantidade + "× " + dados.produto : dados.produto, dados.codigo, evento.numeroMesa !== null ? "Mesa " + evento.numeroMesa : undefined, dados.responsavel, dados.autor].filter(Boolean).join(" · ") || evento.detalhes : evento.detalhes;
      return <li key={evento.id} className={cancelamentoRecente ? "evento-historico cancelamento-recente" : "evento-historico"}>
        <strong>{titulos[evento.acao] ?? evento.acao.replaceAll("_", " ")}</strong><span>{descricao}</span><time>{new Date(evento.criadoEm).toLocaleString("pt-BR")}</time>
      </li>;
    })}</ol>}
  </section>;
}
