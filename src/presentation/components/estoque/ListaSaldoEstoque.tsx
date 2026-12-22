import type { ProdutoResumoEstoque } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { CartaoSaldoEstoque } from "./CartaoSaldoEstoque";

export function ListaSaldoEstoque({ produtos, aoAjustar }: {
  produtos: ProdutoResumoEstoque[];
  aoAjustar: (produto: ProdutoResumoEstoque) => void;
}) {
  if (!produtos.length) {
    return <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">
      Nenhum produto corresponde a este filtro.
    </p>;
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {produtos.map((produto) => (
        <CartaoSaldoEstoque key={produto.id} produto={produto} aoAjustar={() => aoAjustar(produto)} />
      ))}
    </div>
  );
}
