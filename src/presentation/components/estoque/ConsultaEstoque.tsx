"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, PackagePlus, Search, Settings2 } from "lucide-react";
import type { ResumoEstoqueEVendas } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { mensagemErroRespostaApi } from "@/presentation/services/mensagemErroRespostaApi";
import { StatusSincronizacao } from "@/presentation/components/StatusSincronizacao";
import { ListaSaldoEstoque } from "./ListaSaldoEstoque";
import { ModalAjusteEstoque } from "./ModalAjusteEstoque";

function dataHoje(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function ConsultaEstoque() {
  const [data, setData] = useState(dataHoje);
  const [dados, setDados] = useState<ResumoEstoqueEVendas | null>(null);
  const [busca, setBusca] = useState("");
  const [somenteBaixo, setSomenteBaixo] = useState(false);
  const [ajuste, setAjuste] = useState<ResumoEstoqueEVendas["produtos"][number] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async (dia: string) => {
    setCarregando(true);
    try {
      const resposta = await fetch(`/api/estoque?data=${encodeURIComponent(dia)}`, { cache: "no-store" });
      if (!resposta.ok) throw new Error(await mensagemErroRespostaApi(resposta, "Não foi possível carregar o estoque."));
      setDados(await resposta.json() as ResumoEstoqueEVendas);
      setErro("");
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível carregar o estoque.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(data); }, [carregar, data]);
  const produtosVisiveis = useMemo(() => {
    const termo = normalizar(busca.trim());
    return (dados?.produtos ?? []).filter((produto) =>
      (!somenteBaixo || produto.estoqueBaixo) && normalizar(produto.nome).includes(termo),
    );
  }, [dados, busca, somenteBaixo]);

  return (
    <main className="mx-auto max-w-7xl space-y-5 overflow-y-auto pb-24">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Estoque e vendas</h1>
          <p className="mt-1 text-slate-600">Saldos, alertas e movimento do restaurante.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusSincronizacao />
          <Link href="/pdv" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800">
            <ArrowLeft size={17} aria-hidden="true" /> Voltar ao caixa
          </Link>
        </div>
      </header>

      {erro && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">{erro}</p>}

      <section className="grid gap-4 rounded-2xl bg-slate-900 p-4 text-white sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
        <div>
          <h2 className="text-lg font-semibold">Resumo de vendas</h2>
          <label className="mt-3 inline-flex flex-wrap items-center gap-2 text-sm text-slate-200">
            Dia consultado
            <input type="date" value={data} onChange={(evento) => setData(evento.target.value)}
              className="min-h-11 rounded-lg border border-slate-600 bg-slate-800 px-3 text-white" />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:min-w-72">
          <div><p className="text-sm text-slate-300">Total vendido</p>
            <strong className="mt-1 block text-2xl tabular-nums">{dados ? CalculadoraFinanceira.formatarMoedaBRL(dados.vendas.totalVendidoCentavos) : "—"}</strong></div>
          <div><p className="text-sm text-slate-300">Comandas fechadas</p>
            <strong className="mt-1 block text-2xl tabular-nums">{dados?.vendas.quantidadeVendas ?? "—"}</strong></div>
          <div className="col-span-2 text-sm text-slate-200">
            {dados ? `${dados.vendas.quantidadeItens} itens vendidos no período` : "Carregando resumo…"}
          </div>
        </div>
      </section>

      <section aria-labelledby="titulo-itens-vendidos" className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 id="titulo-itens-vendidos" className="font-semibold text-slate-900">Itens vendidos no período</h2>
        <div className="mt-2 max-w-xl divide-y divide-slate-100">
          {dados?.vendas.itensPorProduto.map((item) => (
            <div key={item.produtoId} className="flex justify-between gap-3 py-2 text-sm">
              <span className="text-slate-700">{item.produtoNome}</span><strong className="tabular-nums text-slate-900">{item.quantidade}</strong>
            </div>
          ))}
          {!dados?.vendas.itensPorProduto.length && <p className="py-3 text-sm text-slate-600">Nenhum item vendido nesta data.</p>}
        </div>
      </section>

      <section aria-labelledby="titulo-saldos">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id="titulo-saldos" className="text-xl font-bold text-slate-900">Saldos de estoque</h2>
            <p className="text-sm text-slate-600">{dados?.produtos.length ?? 0} produtos controlados</p></div>
          <div className="flex flex-wrap gap-2">
            <Link href="/estoque/entrada" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-3 font-semibold text-white">
              <PackagePlus size={17} aria-hidden="true" /> Registrar Compra
            </Link>
            <Link href="/produtos"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800">
              <Settings2 size={17} aria-hidden="true" /> Configurar Produtos
            </Link>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="flex min-h-11 flex-1 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-slate-500">
            <Search size={18} aria-hidden="true" /><input value={busca} onChange={(evento) => setBusca(evento.target.value)}
              placeholder="Buscar produto" aria-label="Buscar produto no estoque" className="w-full bg-transparent text-slate-900 outline-none" />
          </label>
          <div className="flex gap-2" role="group" aria-label="Filtrar produtos">
            <button type="button" aria-pressed={!somenteBaixo} onClick={() => setSomenteBaixo(false)}
              className={`min-h-11 rounded-lg border px-3 font-semibold ${!somenteBaixo ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-800"}`}>
              Todos
            </button>
            <button type="button" aria-pressed={somenteBaixo} onClick={() => setSomenteBaixo(true)}
              className={`min-h-11 rounded-lg border px-3 font-semibold ${somenteBaixo ? "border-red-700 bg-red-700 text-white" : "border-slate-300 bg-white text-slate-800"}`}>
              Baixo / Em falta
            </button>
          </div>
        </div>
        {carregando && <p className="py-4 text-sm text-slate-600" role="status">Atualizando estoque…</p>}
        <div className="mt-3"><ListaSaldoEstoque produtos={produtosVisiveis} aoAjustar={setAjuste} /></div>
      </section>

      {ajuste && <ModalAjusteEstoque produto={ajuste} aoFechar={() => setAjuste(null)}
        aoSalvar={() => { void carregar(data); }} />}
    </main>
  );
}
