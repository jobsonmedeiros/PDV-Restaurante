"use client";
import { ArrowDownLeft, ArrowUpRight, Banknote } from "lucide-react";
import { useState } from "react";
import { SugestoesTroco } from "./SugestoesTroco";
import { HistoricoDinheiro } from "./HistoricoDinheiro";
import { CalculadoraFinanceira, type MovimentacaoNota } from "@/domain/services/CalculadoraFinanceira";
interface Propriedades {
  bloqueado: boolean;
  saldoRestanteCentavos: number;
  totalRecebidoDinheiroCentavos: number;
  totalDevolvidoDinheiroCentavos: number;
  liquidoNotasCentavos: number;
  trocoCentavos: number;
  movimentacoesNotas: MovimentacaoNota[];
  aoRemoverNota: (id: string) => void;
  aoRegistrarNota: (tipo: "RECEBI" | "DEVOLVI", valor: string) => boolean;
  aoEditarNota: (id: string, valor: string) => boolean;
}
export function ConferenciaCedulas({ bloqueado, totalRecebidoDinheiroCentavos, totalDevolvidoDinheiroCentavos, liquidoNotasCentavos,
  trocoCentavos, movimentacoesNotas, aoRemoverNota, aoRegistrarNota, aoEditarNota }: Propriedades) {
  const [valorNota, setValorNota] = useState("");
  return <section className="conferencia-cedulas" aria-label="Pagamento em dinheiro">
    <div className="titulo-pagamento"><h3><Banknote size={18} />Dinheiro</h3><span>Notas e moedas</span></div>
    <div className="resumo-cedulas">
      <div><span>Recebido (+)</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(totalRecebidoDinheiroCentavos)}</strong></div>
      <div><span>Devolvido (−)</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(totalDevolvidoDinheiroCentavos)}</strong></div>
      <div><span>Em mãos</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(liquidoNotasCentavos)}</strong></div>
    </div>
    <div className={"troco-destaque " + (trocoCentavos > 0 ? "com-troco" : "")} aria-live="polite"><span>Ainda devolver</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(trocoCentavos)}</strong></div>
    <div className="entrada-cedulas">
      <label className="campo-moeda"><span>R$</span><input aria-label="Valor recebido ou devolvido" disabled={bloqueado} inputMode="decimal" placeholder="0,00" value={valorNota} onChange={evento => setValorNota(evento.target.value)} /></label>
      <div className="acoes-cedulas">
        <button type="button" disabled={bloqueado} className="botao-recebi" onClick={() => { if (aoRegistrarNota("RECEBI", valorNota)) setValorNota(""); }}><ArrowDownLeft size={17} />Recebi</button>
        <button type="button" disabled={bloqueado || liquidoNotasCentavos <= 0} title="Registre uma nota devolvida durante a troca ou o troco já entregue ao cliente" className="botao-devolvi" onClick={() => { if (aoRegistrarNota("DEVOLVI", valorNota)) setValorNota(""); }}><ArrowUpRight size={17} />Devolvi</button>
      </div>
    </div>
    <HistoricoDinheiro movimentos={movimentacoesNotas} bloqueado={bloqueado} aoEditar={aoEditarNota} aoRemover={aoRemoverNota} />
    <SugestoesTroco trocoCentavos={trocoCentavos} bloqueado={bloqueado} aoPreencher={setValorNota} />
  </section>;
}
