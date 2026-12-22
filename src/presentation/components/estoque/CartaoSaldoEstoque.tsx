import { AlertTriangle } from "lucide-react";
import type { ProdutoResumoEstoque } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { ImagemProdutoEstoque } from "./ImagemProdutoEstoque";

export function CartaoSaldoEstoque({ produto, aoAjustar }: {
  produto: ProdutoResumoEstoque;
  aoAjustar: () => void;
}) {
  const baixo = produto.estoqueAtual <= produto.estoqueMinimo;
  return (
    <article className={`flex min-w-0 items-center gap-3 rounded-xl border bg-white p-3 ${
      baixo ? "border-red-300" : "border-slate-200"
    }`}>
      <ImagemProdutoEstoque url={produto.imagemUrl} nome={produto.nome} />
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold text-slate-900">{produto.nome}</h3>
        <p className="truncate text-sm text-slate-600">{produto.descricaoEmbalagem || "Embalagem não informada"}</p>
        <p className={`mt-1 flex items-center gap-1 text-sm font-bold tabular-nums ${
          baixo ? "text-red-700" : "text-slate-800"
        }`}>
          {baixo && <AlertTriangle size={15} aria-hidden="true" />}
          Saldo: {produto.estoqueAtual} · Mínimo: {produto.estoqueMinimo}
        </p>
      </div>
      <button
        type="button"
        onClick={aoAjustar}
        className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
      >
        Ajustar
      </button>
    </article>
  );
}
