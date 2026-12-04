"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { obterSessaoAtualAction, encerrarSessaoAction, SessaoOperador } from "@/actions/autenticacao";
import { obterDadosPdvAction } from "@/actions/pagamentos";
import { FeedNotificacoes } from "@/presentation/components/FeedNotificacoes";
import { ResumoItensComanda } from "@/presentation/components/ResumoItensComanda";
import {
  listarComandasAbertasPainelAction,
  abrirComandaAction,
  lancarItemComandaAction,
  marcarItemEntregueAction,
  cancelarItemComandaAction,
  ComandaPainelResumo,
} from "@/actions/comandas";
import { ModalPinGerente } from "@/presentation/components/ModalPinGerente";

export default function PaginaPainelSalao() {
  const router = useRouter();
  const [sessao, setSessao] = useState<SessaoOperador | null>(null);
  const [comandas, setComandas] = useState<ComandaPainelResumo[]>([]);
  const [produtosDisponiveis, setProdutosDisponiveis] = useState<Array<{ id: number; nome: string; precoCentavos: number }>>([]);
  const [comandaSelecionadaId, setComandaSelecionadaId] = useState<number | null>(null);

  const [totalMesas, setTotalMesas] = useState(15);
  const [modoPapel, setModoPapel] = useState(false);
  const [busca, setBusca] = useState("");
  const [mesaNova, setMesaNova] = useState<number | null>(1);
  const [nomeClienteNovo, setNomeClienteNovo] = useState("");
  const [observacaoItem, setObservacaoItem] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [itemParaCancelar, setItemParaCancelar] = useState<number | null>(null);
  const [erroPinModal, setErroPinModal] = useState<string | null>(null);

  const atualizarTudo = useCallback(async () => {
    try {
      const dados = await obterDadosPdvAction();
      setComandas(dados.comandasAbertas); setProdutosDisponiveis(dados.produtos); setTotalMesas(dados.totalMesas);
      setModoPapel(dados.modoOperacao === "COMANDA_PAPEL");
    } catch { setAviso({ tipo: "erro", texto: "Não foi possível atualizar. Confira a conexão e sua sessão." }); }
  }, []);
  useEffect(() => {
    let cancelado = false;
    let intervalo: ReturnType<typeof setInterval> | undefined;
    obterSessaoAtualAction().then(async usuario => {
      if (cancelado) return;
      if (!usuario) { router.push("/login"); return; }
      setSessao(usuario); await atualizarTudo();
      if (!cancelado) intervalo = setInterval(atualizarTudo, 3000);
    }).catch(() => setAviso({ tipo: "erro", texto: "Servidor indisponível." }));
    return () => { cancelado = true; if (intervalo) clearInterval(intervalo); };
  }, [router, atualizarTudo]);

  async function handleAbrirComanda(e: React.FormEvent) {
    e.preventDefault();
    const res = await abrirComandaAction({
      numeroMesa: mesaNova,
      nomeResponsavel: nomeClienteNovo,
    });
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao abrir comanda." });
      return;
    }
    setNomeClienteNovo("");
    setComandaSelecionadaId(res.comandaId || null);
    setAviso({ tipo: "sucesso", texto: `Comanda ${res.codigoDiario} aberta!` });
    atualizarTudo();
  }

  async function handleLancarItem(produtoId: number) {
    const alvoId = comandaSelecionadaId || comandas[0]?.id;
    if (!alvoId) {
      setAviso({ tipo: "erro", texto: "Abra ou selecione uma comanda primeiro." });
      return;
    }
    const res = await lancarItemComandaAction({
      comandaId: alvoId,
      produtoId,
      quantidade: 1,
      observacao: observacaoItem,
    });
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao lançar item." });
      return;
    }
    setObservacaoItem("");
    atualizarTudo();
  }

  async function handleCancelarItem(itemId: number, pinGerente?: string) {
    const res = await cancelarItemComandaAction(itemId, pinGerente);
    if (!res.sucesso && "exigePinGerente" in res && res.exigePinGerente) {
      setItemParaCancelar(itemId);
      setErroPinModal(pinGerente ? res.erro || "PIN inválido." : null);
      return;
    }
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Não foi possível cancelar." });
      return;
    }
    setItemParaCancelar(null);
    setErroPinModal(null);
    atualizarTudo();
  }

  if (!sessao) return <div className="p-6 text-sm font-bold">Carregando painel...</div>;
  const comandaAtiva = comandas.find((c) => c.id === comandaSelecionadaId) || comandas[0];

  return (
    <div className="min-h-screen bg-slate-100 p-3 space-y-3">
      <ModalPinGerente
        aberto={itemParaCancelar !== null}
        titulo="Cancelamento de Item de Colega"
        descricao="Este item foi lançado por outro colaborador. Digite o PIN do Gerente para confirmar o cancelamento."
        mensagemErro={erroPinModal}
        aoConfirmar={(pin) => itemParaCancelar && handleCancelarItem(itemParaCancelar, pin)}
        aoCancelar={() => {
          setItemParaCancelar(null);
          setErroPinModal(null);
        }}
      />

      <header className="bg-white rounded-xl shadow p-3 flex flex-wrap justify-between items-center gap-2">
        <div>
          <h1 className="text-base font-black text-slate-900">Painel Compartilhado ao Vivo</h1>
          <p className="text-xs text-slate-500">
            Colaborador: <strong>{sessao.nome}</strong> ({sessao.perfil}) • Atualização automática a cada 3s
          </p>
        </div>
        <div className="flex gap-2">
          {(sessao.perfil === "CAIXA" || sessao.perfil === "GERENTE") && (
            <button type="button" onClick={() => router.push("/pdv")} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer">
              Ir para Caixa (PDV)
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await encerrarSessaoAction();
              router.push("/login");
            }}
            className="bg-red-100 text-red-900 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            Sair
          </button>
        </div>
      </header>

      {aviso && (
        <div className={`p-2.5 rounded-xl text-xs font-bold flex justify-between ${aviso.tipo === "erro" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>
          <span>{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} className="underline cursor-pointer">Fechar</button>
        </div>
      )}

      {modoPapel && <p className="bg-amber-100 p-3 rounded">Comanda de Papel: os lançamentos são feitos no PDV. O salão será usado quando os tablets estiverem em operação.</p>}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Coluna 1: Abrir Nova Comanda e Listar Abertas */}
        <div className="lg:col-span-4 space-y-3">
          <form onSubmit={handleAbrirComanda} className="bg-white rounded-xl shadow p-3 space-y-2">
            <h2 className="font-black text-xs text-slate-800 uppercase">Abrir Nova Comanda</h2>
            <div className="flex flex-wrap gap-1">
              <button type="button" onClick={() => setMesaNova(null)} className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${mesaNova === null ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
                Balcão
              </button>
              {Array.from({ length: totalMesas }, (_, i) => i + 1).map((m) => (
                <button key={m} type="button" onClick={() => setMesaNova(m)} className={`w-7 py-1 rounded text-xs font-bold cursor-pointer ${mesaNova === m ? "bg-emerald-600 text-white" : "bg-slate-100"}`}>
                  {m}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input required type="text" placeholder="Nome do responsável (obrigatório)" value={nomeClienteNovo} onChange={(e) => setNomeClienteNovo(e.target.value)} className="flex-1 border rounded px-2.5 py-1.5 text-xs" />
              <button type="submit" className="bg-emerald-600 text-white px-3 py-1.5 rounded text-xs font-extrabold cursor-pointer">
                + Abrir
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl shadow p-3 space-y-2">
            <input aria-label="Buscar comanda" placeholder="Buscar nome, mesa ou número" value={busca} onChange={e => setBusca(e.target.value)} className="w-full border rounded p-2" />
          <h2 className="font-black text-xs text-slate-800 uppercase">Comandas Abertas ({comandas.length})</h2>
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {comandas.filter(c => (c.codigoDiario + " " + c.numeroMesa + " " + c.nomeResponsavel).toLowerCase().includes(busca.toLowerCase())).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setComandaSelecionadaId(c.id)}
                  className={`w-full p-2.5 rounded-lg border text-left flex justify-between items-center cursor-pointer ${
                    comandaAtiva?.id === c.id ? "bg-emerald-50 border-emerald-600" : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div>
                    <p className="text-xs font-black text-slate-900">
                      {c.numeroMesa ? `Mesa ${c.numeroMesa}` : "Balcão"} • {c.nomeResponsavel}
                    </p>
                    <ResumoItensComanda itens={c.itens} />
                    <p className="text-[10px] text-slate-500">Código: {c.codigoDiario}</p>
                  </div>
                  <strong className="text-xs text-emerald-800">
                    {CalculadoraFinanceira.formatarMoedaBRL(c.valorTotalCentavos)}
                  </strong>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Coluna 2: Cardápio Disponível + Observação */}
        <div className="lg:col-span-4 bg-white rounded-xl shadow p-3 space-y-2">
          <h2 className="font-black text-xs text-slate-800 uppercase">Lançar Item na Comanda</h2>
          <input
            type="text"
            placeholder="Observação (ex: Suco sem açúcar, bem passado...)"
            value={observacaoItem}
            onChange={(e) => setObservacaoItem(e.target.value)}
            className="w-full border border-amber-300 bg-amber-50 rounded px-2.5 py-1.5 text-xs font-medium"
          />
          <div className="grid grid-cols-2 gap-1.5 max-h-[28rem] overflow-y-auto">
            {produtosDisponiveis.map((prod) => (
              <button
                key={prod.id}
                type="button"
                onClick={() => handleLancarItem(prod.id)}
                className="p-2.5 rounded-lg border border-slate-200 hover:border-emerald-500 bg-slate-50 text-left cursor-pointer"
              >
                <p className="text-xs font-bold text-slate-900 leading-tight">{prod.nome}</p>
                <p className="text-xs font-black text-emerald-700 mt-1">
                  {CalculadoraFinanceira.formatarMoedaBRL(prod.precoCentavos)}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Coluna 3: Pedidos da Comanda Ativa (Cozinha / Garçom / Bufê) */}
        <div className="lg:col-span-4 bg-white rounded-xl shadow p-3 space-y-2">
          <h2 className="font-black text-xs text-slate-800 uppercase">
            {comandaAtiva ? `Itens — ${comandaAtiva.nomeResponsavel} (${comandaAtiva.codigoDiario})` : "Selecione uma Comanda"}
          </h2>
          {comandaAtiva && (
            <div className="divide-y max-h-[30rem] overflow-y-auto">
              {comandaAtiva.itens.map((item) => (
                <div key={item.id} className={`py-2 flex justify-between items-start gap-2 text-xs ${item.cancelado ? "opacity-50 line-through bg-red-50 px-1.5 rounded" : ""}`}>
                  <div>
                    <p className="font-bold">{item.quantidade}x {item.nomeHistorico}</p>
                    <p>Entregue: {item.quantidadeEntregue}/{item.quantidade}</p>
                    {item.observacao && <p className="text-[11px] font-bold text-amber-800">Obs: {item.observacao}</p>}
                    <p className="text-[10px] text-slate-500">Por: {item.autorNome}</p>
                  </div>
                  {!item.cancelado && (
                    <div className="flex gap-1 shrink-0">
                      {!item.entregue && item.quantidade - item.quantidadeEntregue > 1 && <button type="button" onClick={async () => { const resultado = await marcarItemEntregueAction(item.id, 1); if (!resultado.sucesso) setAviso({ tipo: "erro", texto: resultado.erro }); await atualizarTudo(); }} className="border rounded p-2">Entregar 1</button>}
                      {!item.entregue ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const resultado = await marcarItemEntregueAction(item.id);
                            if (!resultado.sucesso) setAviso({ tipo: "erro", texto: resultado.erro });
                            atualizarTudo();
                          }}
                          className="bg-blue-600 text-white px-2 py-1 rounded text-[11px] font-bold cursor-pointer"
                        >
                          Entregar restante
                        </button>
                      ) : (
                        <span className="bg-emerald-100 text-emerald-800 px-2 py-1 rounded text-[11px] font-bold">Entregue</span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancelarItem(item.id)}
                        className="bg-red-100 text-red-800 px-2 py-1 rounded text-[11px] font-bold cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <FeedNotificacoes />
    </div>
  );
}
