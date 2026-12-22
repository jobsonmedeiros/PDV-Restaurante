"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ResumoEstoqueEVendas } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { mensagemErroRespostaApi } from "@/presentation/services/mensagemErroRespostaApi";
import { sincronizarNuvemSilenciosamente } from "@/presentation/services/sincronizarNuvemSilenciosamente";
import { StatusSincronizacao } from "@/presentation/components/StatusSincronizacao";
import { CartaoEntradaEstoque } from "./CartaoEntradaEstoque";
import { FiltrosEntradaEstoque } from "./FiltrosEntradaEstoque";

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function EntradaEstoque() {
  const [dados, setDados] = useState<ResumoEstoqueEVendas | null>(null);
  const [busca, setBusca] = useState("");
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [quantidades, setQuantidades] = useState<Map<number, string>>(() => new Map());
  const [carregando, setCarregando] = useState(true);
  const [confirmando, setConfirmando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const resposta = await fetch("/api/estoque", { cache: "no-store" });
      if (!resposta.ok) throw new Error(await mensagemErroRespostaApi(resposta, "Não foi possível carregar os produtos."));
      setDados(await resposta.json() as ResumoEstoqueEVendas);
    } catch (falha) {
      setAviso({ tipo: "erro", texto: falha instanceof Error ? falha.message : "Não foi possível carregar os produtos." });
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);
  const produtos = useMemo(
    () => dados?.produtosConfiguraveis.filter((produto) => produto.controlarEstoque) ?? [],
    [dados],
  );
  const categorias = useMemo(() => [...new Map(produtos.map(({ categoriaId, categoriaNome }) => [categoriaId, categoriaNome] as const))], [produtos]);
  const visiveis = useMemo(() => {
    const termo = normalizar(busca.trim());
    return produtos.filter((produto) =>
      (categoriaId === null || produto.categoriaId === categoriaId)
      && normalizar(produto.nome).includes(termo),
    );
  }, [produtos, busca, categoriaId]);
  const quantidadeInvalida = useMemo(() => [...quantidades.values()].some((valor) => valor !== ""
    && (!Number.isSafeInteger(Number(valor)) || Number(valor) < 0 || Number(valor) > 2147483647)), [quantidades]);
  const totalItens = useMemo(() => [...quantidades.values()].reduce((total, valor) =>
    total + (Number.isSafeInteger(Number(valor)) && Number(valor) > 0 ? Number(valor) : 0), 0), [quantidades]);

  function alterarQuantidade(id: number, valor: string) {
    setQuantidades((atuais) => {
      const proximas = new Map(atuais);
      proximas.set(id, valor);
      return proximas;
    });
  }

  function somarQuantidade(id: number, variacao: number) {
    const atual = Number(quantidades.get(id)) || 0;
    alterarQuantidade(id, String(Math.max(0, atual + variacao)));
  }

  async function confirmarEntrada() {
    if (quantidadeInvalida) {
      setAviso({ tipo: "erro", texto: "Use quantidades inteiras entre zero e 2.147.483.647." });
      return;
    }
    const itens = [...quantidades].filter(([, valor]) => Number(valor) > 0)
      .map(([produtoId, valor]) => ({ produtoId, quantidade: Number(valor) }));
    if (!itens.length) {
      setAviso({ tipo: "erro", texto: "Informe ao menos uma quantidade inteira maior que zero." });
      return;
    }
    setConfirmando(true);
    setAviso(null);
    try {
      const resposta = await fetch("/api/estoque/entrada", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itens, observacao: "Entrada de compra" }),
      });
      if (!resposta.ok) throw new Error(await mensagemErroRespostaApi(resposta, "A entrada não foi registrada."));
      setQuantidades(new Map());
      setAviso({ tipo: "sucesso", texto: "Entrada de compra registrada." });
      void sincronizarNuvemSilenciosamente();
      await carregar();
    } catch (falha) {
      setAviso({ tipo: "erro", texto: falha instanceof Error ? falha.message : "Não foi possível confirmar a entrada." });
    } finally {
      setConfirmando(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-5 overflow-y-auto pb-24">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Entrada de compras</h1>
          <p className="mt-1 text-slate-600">Registre as quantidades recebidas por produto.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusSincronizacao />
          <Link href="/estoque" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800">
            <ArrowLeft size={17} aria-hidden="true" /> Voltar ao estoque
          </Link>
        </div>
      </header>

      {aviso && <p role={aviso.tipo === "erro" ? "alert" : "status"}
        className={`rounded-xl border p-3 text-sm font-medium ${aviso.tipo === "erro" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
        {aviso.texto}
      </p>}
      <FiltrosEntradaEstoque busca={busca} aoBuscar={setBusca} categorias={categorias}
        categoriaId={categoriaId} aoSelecionar={setCategoriaId} />

      {carregando && <p role="status" className="text-sm text-slate-600">Carregando produtos…</p>}
      {quantidadeInvalida && <p role="alert" className="text-sm font-medium text-red-700">
        Corrija as quantidades: devem ser inteiras e não negativas.
      </p>}
      {!carregando && !visiveis.length && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">
        Nenhum produto controlado corresponde aos filtros.
      </p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((produto) => (
          <CartaoEntradaEstoque key={`${produto.id}-${produto.imagemUrl ?? ""}`} produto={produto}
            quantidade={quantidades.get(produto.id) ?? "0"}
            aoAlterar={(valor) => alterarQuantidade(produto.id, valor)}
            aoSomar={(valor) => somarQuantidade(produto.id, valor)} />
        ))}
      </div>

      <footer className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white p-3 shadow-[0_-4px_18px_rgba(23,26,29,0.08)] min-[761px]:left-[84px] min-[961px]:left-[56px]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-800">Total selecionado <strong className="tabular-nums">{totalItens}</strong></p>
          <button type="button" disabled={confirmando || totalItens <= 0 || quantidadeInvalida} onClick={() => { void confirmarEntrada(); }}
            className="min-h-12 rounded-lg bg-emerald-700 px-4 font-bold text-white disabled:opacity-50">
            {confirmando ? "Registrando…" : "Confirmar Entrada de Compras"}
          </button>
        </div>
      </footer>
    </main>
  );
}
