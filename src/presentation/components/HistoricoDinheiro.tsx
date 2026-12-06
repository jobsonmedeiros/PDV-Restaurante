"use client";
import { useMemo, useRef } from "react";
import { X } from "lucide-react";
import { CalculadoraFinanceira, type MovimentacaoNota } from "@/domain/services/CalculadoraFinanceira";
import { usePaginacaoPorEspaco } from "@/presentation/hooks/usePaginacaoPorEspaco";
import { PaginacaoCompacta } from "./PaginacaoCompacta";
interface Propriedades {
  movimentos: MovimentacaoNota[];
  bloqueado: boolean;
  aoEditar: (id: string, valor: string) => boolean;
  aoRemover: (id: string) => void;
}
const textoValor = (valor: number) => CalculadoraFinanceira.formatarMoedaBRL(valor).replace(/^R\$\s*/, "");
export function HistoricoDinheiro({ movimentos, bloqueado, aoEditar, aoRemover }: Propriedades) {
  const historico = useMemo(() => CalculadoraFinanceira.detalharHistoricoNotas(movimentos), [movimentos]);
  const elemento = useRef<HTMLDivElement>(null);
  const paginacao = usePaginacaoPorEspaco(elemento, historico.length, 44, false, true);
  return <section className="historico-dinheiro" aria-label="Histórico do dinheiro">
    <div className="titulo-historico"><strong>Movimentações</strong><span>{historico.length} registros</span></div>
    <div className="lista-historico-dinheiro" ref={elemento}>
      {!historico.length ? <p className="historico-vazio">Cada recebimento e devolução aparece aqui.</p> :
        <ol className="historico-cedulas">{historico.slice(paginacao.inicio, paginacao.fim).map((movimento, indice) =>
          <li key={movimento.id}>
            <div className="descricao-movimento"><strong className={movimento.tipo === "RECEBI" ? "entrada" : "saida"}>{paginacao.inicio + indice + 1}. {movimento.tipo === "RECEBI" ? "Recebi" : "Devolvi"}</strong>
              <small>Em mãos: {CalculadoraFinanceira.formatarMoedaBRL(movimento.saldoCentavos)}</small></div>
            <input key={movimento.id + ":" + movimento.valorCentavos} aria-label={"Valor do movimento " + (paginacao.inicio + indice + 1)} disabled={bloqueado} inputMode="decimal" defaultValue={textoValor(movimento.valorCentavos)}
              onBlur={evento => { if (!aoEditar(movimento.id, evento.target.value)) evento.target.value = textoValor(movimento.valorCentavos); }} />
            <button type="button" disabled={bloqueado} aria-label="Corrigir: remover movimento" title="Remover somente um registro feito por engano" onClick={() => aoRemover(movimento.id)}><X size={15} /></button>
          </li>)}</ol>}
    </div>
    {historico.length > 0 && <PaginacaoCompacta {...paginacao} nome="movimentações de dinheiro" />}
  </section>;
}
