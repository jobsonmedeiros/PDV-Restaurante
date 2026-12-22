"use client";

import type { ProdutoConfiguravelEstoque } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { ImagemProdutoEstoque } from "./ImagemProdutoEstoque";

export function CartaoEntradaEstoque({ produto, quantidade, aoAlterar, aoSomar }: {
  produto: ProdutoConfiguravelEstoque;
  quantidade: string;
  aoAlterar: (valor: string) => void;
  aoSomar: (valor: number) => void;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <ImagemProdutoEstoque url={produto.imagemUrl} nome={produto.nome} grande />
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{produto.categoriaNome}</p>
        <h2 className="mt-1 font-bold leading-snug text-slate-900">{produto.nome}</h2>
        <p className="mt-1 min-h-6 text-sm text-slate-600">{produto.descricaoEmbalagem || "Embalagem não informada"}</p>
        <p className="mt-2 text-sm font-medium tabular-nums text-slate-800">Estoque atual: {produto.estoqueAtual}</p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[1, 6, 12].map((valor) => (
            <button key={valor} type="button" onClick={() => aoSomar(valor)}
              className="min-h-11 rounded-lg border border-emerald-200 bg-emerald-50 font-bold text-emerald-900 hover:bg-emerald-100">
              +{valor}
            </button>
          ))}
          <button type="button" disabled={Number(quantidade) < 1} onClick={() => aoSomar(-1)}
            className="min-h-11 rounded-lg border border-slate-300 bg-slate-50 font-bold text-slate-700 hover:bg-slate-100">
            -1
          </button>
        </div>
        <label className="mt-3 text-sm font-medium text-slate-700">
          Quantidade recebida
          <input type="number" min={0} max={2147483647} step={1} inputMode="numeric"
            value={quantidade} onChange={(evento) => aoAlterar(evento.target.value)}
            className="mt-1 min-h-12 w-full rounded-lg border border-slate-300 px-3 text-center text-lg font-bold tabular-nums" />
        </label>
      </div>
    </article>
  );
}
