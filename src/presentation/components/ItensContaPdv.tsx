"use client";
import { ShoppingBag, Trash2 } from "lucide-react";
import type { Comanda } from "@/domain/entities/Comanda";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
interface Propriedades { comanda?: Comanda; bloqueado: boolean; totalCentavos: number; aoRemover: (id: string) => void }
export function ItensContaPdv({ comanda, bloqueado, totalCentavos, aoRemover }: Propriedades) {
  const itens = comanda?.listarItensAgrupados() ?? [];
  return <section className="conferencia-itens-pdv" aria-label="Conferir itens da venda">
    <div className="titulo-area-pdv"><h3>Itens da venda</h3><span>Quantidade · valor</span></div>
    <ul className="lista-itens-conta" aria-live="polite">
      {!itens.length ? <li className="conta-vazia"><ShoppingBag size={24} /><strong>Comece pelo cardápio</strong><p>Clique nos produtos para adicionar.</p></li> :
        itens.map(item => <li className="item-conta" key={item.id}>
          <div className="nome-item"><strong title={item.produto.nome}>{item.quantidade} × {item.produto.nome}</strong><small>Por {item.inseridoPorNome}</small></div>
          <strong className="preco-item">{CalculadoraFinanceira.formatarMoedaBRL(item.subtotalCentavos)}</strong>
          <button type="button" className="remover-item" disabled={bloqueado} title={"Remover lançamento de " + item.itemRemocao.quantidade + " unidade(s)"}
            aria-label={"Remover " + item.itemRemocao.quantidade + " unidade(s) de " + item.produto.nome} onClick={() => aoRemover(item.itemRemocao.id)}><Trash2 size={16} /></button>
        </li>)}
    </ul>
    <div className="total-conta"><span>Total da venda</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(totalCentavos)}</strong></div>
  </section>;
}
