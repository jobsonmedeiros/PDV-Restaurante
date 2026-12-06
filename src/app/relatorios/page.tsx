"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import {
  obterRelatorioGerencialAction,
  RelatorioGerencialDados,
} from "@/actions/relatorios";

export default function PaginaRelatorios() {
  const router = useRouter();
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [dados, setDados] = useState<RelatorioGerencialDados | null>(null);
  const [erro, setErro] = useState("");

  const carregarRelatorio = useCallback(
    async (ini?: string, fim?: string) => {
      const res = await obterRelatorioGerencialAction(ini, fim);
      if (!res.sucesso || !res.dados) {
        setErro(res.erro || "Sem permissão para visualizar relatórios.");
        return;
      }
      setErro("");
      setDados(res.dados);
      if (!ini) setDataInicio(res.dados.dataInicio);
      if (!fim) setDataFim(res.dados.dataFim);
    },
    []
  );

  useEffect(() => {
    obterRelatorioGerencialAction().then(resultado => {
      if (!resultado.sucesso || !resultado.dados) { setErro(resultado.erro ?? "Sem acesso."); return; }
      setDados(resultado.dados); setDataInicio(resultado.dados.dataInicio); setDataFim(resultado.dados.dataFim);
    }).catch(() => setErro("Servidor indisponível. Tente novamente."));
  }, []);

  if (erro) {
    return (
      <div className="min-h-screen bg-slate-100 p-6 flex flex-col items-center justify-center gap-3">
        <p className="bg-red-100 text-red-900 font-bold text-sm px-4 py-3 rounded-xl">{erro}</p>
        <button type="button" onClick={() => router.push("/login")} className="bg-slate-900 text-white px-4 py-2 rounded-lg text-xs font-bold cursor-pointer">
          Voltar ao Login
        </button>
      </div>
    );
  }

  if (!dados) {
    return <div className="p-6 text-sm font-bold text-slate-600">Calculando relatório gerencial...</div>;
  }
  return (
    <div className="min-h-screen bg-slate-100 p-4 space-y-4">
      <header className="bg-white rounded-xl shadow p-3 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-lg font-black text-slate-900">Relatório Gerencial de Vendas</h1>
          <p className="text-xs text-slate-500">Resumo por forma de pagamento, ticket médio e ranking de itens</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="border rounded-lg px-2.5 py-1.5 text-xs font-bold"
          />
          <span className="text-xs font-bold text-slate-500">até</span>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="border rounded-lg px-2.5 py-1.5 text-xs font-bold"
          />
          <button
            type="button"
            onClick={() => carregarRelatorio(dataInicio, dataFim)}
            className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            Filtrar
          </button>
          <button
            type="button"
            onClick={() => router.push("/pdv")}
            className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            Voltar ao PDV
          </button>
        </div>
      </header>

      {/* Indicadores Gerais */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-900 text-white rounded-xl shadow p-4">
          <span className="text-xs text-slate-300 font-bold uppercase">Faturamento Total</span>
          <p className="text-2xl font-black mt-1">
            {CalculadoraFinanceira.formatarMoedaBRL(dados.faturamentoTotalCentavos)}
          </p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <span className="text-xs text-slate-500 font-bold uppercase">Vendas Finalizadas</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{dados.quantidadeVendas}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <span className="text-xs text-slate-500 font-bold uppercase">Ticket Médio</span>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {CalculadoraFinanceira.formatarMoedaBRL(dados.ticketMedioCentavos)}
          </p>
        </div>
      </div>

      {/* Totais por Forma de Pagamento */}
      <div className="bg-white rounded-xl shadow p-4 space-y-2">
        <h2 className="font-black text-sm text-slate-900 border-b pb-2">Totais por Forma de Pagamento</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <span className="text-emerald-800 font-bold block">Dinheiro (Líquido)</span>
            <strong className="text-lg font-black text-emerald-950">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.totaisPorForma.DINHEIRO)}
            </strong>
          </div>
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3">
            <span className="text-teal-800 font-bold block">Pix</span>
            <strong className="text-lg font-black text-teal-950">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.totaisPorForma.PIX)}
            </strong>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
            <span className="text-blue-800 font-bold block">Cartão Débito</span>
            <strong className="text-lg font-black text-blue-950">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.totaisPorForma.DEBITO)}
            </strong>
          </div>
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3">
            <span className="text-indigo-800 font-bold block">Cartão Crédito</span>
            <strong className="text-lg font-black text-indigo-950">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.totaisPorForma.CREDITO)}
            </strong>
          </div>
        </div>
      </div>

      <section className="bg-white p-4 rounded-xl space-y-2"><h2 className="font-bold">Devoluções confirmadas no período ({dados.quantidadeDevolucoes})</h2>
        <p>Vendas brutas: {CalculadoraFinanceira.formatarMoedaBRL(dados.faturamentoBrutoCentavos)} · Devoluções: {CalculadoraFinanceira.formatarMoedaBRL(dados.totalDevolucoesCentavos)}</p>
        {dados.devolucoes.map((devolucao, indice) => <p key={indice}>{devolucao.codigo} · {devolucao.data} · {CalculadoraFinanceira.formatarMoedaBRL(devolucao.valorCentavos)} · {devolucao.motivo}</p>)}
        <p>Pagamentos e faturamento são líquidos das devoluções realizadas no período. Estornos em outro dia aparecem no dia da devolução.</p>
      </section>
      {/* Ranking de Produtos e Últimas Vendas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow p-4 space-y-2">
          <h2 className="font-black text-sm text-slate-900 border-b pb-2">Produtos Mais Vendidos</h2>
          {dados.rankingProdutos.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">Nenhuma venda registrada neste período.</p>
          ) : (
            <div className="divide-y text-xs">
              {dados.rankingProdutos.map((prod, idx) => (
                <div key={prod.nome} className="py-2 flex justify-between items-center">
                  <span>
                    <strong className="text-slate-500 mr-1.5">#{idx + 1}</strong>
                    <strong className="text-emerald-800">{prod.quantidadeTotal} ×</strong> <strong>{prod.nome}</strong>
                  </span>
                  <strong className="text-emerald-800">
                    {CalculadoraFinanceira.formatarMoedaBRL(prod.valorTotalCentavos)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow p-4 space-y-2">
          <h2 className="font-black text-sm text-slate-900 border-b pb-2">Histórico de Vendas do Período</h2>
          {dados.ultimasVendas.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">Nenhuma venda finalizada neste período.</p>
          ) : (
            <div className="divide-y text-xs max-h-80 overflow-y-auto">
                            {dados.ultimasVendas.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => router.push(`/vendas/${v.id}/recibo`)}
                  className="w-full py-2 flex justify-between items-center text-left hover:bg-slate-50 px-1.5 rounded cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-slate-900 underline">
                      {v.codigoDiario} • {v.identificacao}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {v.fechadaEm} • {v.formasResumo}
                    </p>
                  </div>
                  <strong className="text-slate-900">
                    {CalculadoraFinanceira.formatarMoedaBRL(v.valorTotalCentavos)}
                  </strong>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
