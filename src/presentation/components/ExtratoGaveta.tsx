import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import type { ResumoTurno } from "@/actions/turno";
export function ExtratoGaveta({ movimentos }: { movimentos: ResumoTurno["movimentacoes"] }) {
  return <section className="border-t pt-3 space-y-2"><h3 className="font-bold">Histórico de reforços, sangrias e devoluções</h3>
    {!movimentos.length && <p>Nenhuma movimentação registrada neste turno.</p>}
    <ol className="max-h-72 overflow-y-auto divide-y">{movimentos.map(movimento => <li className="py-2" key={movimento.id}>
      <strong>{movimento.tipo} · {CalculadoraFinanceira.formatarMoedaBRL(movimento.valorCentavos)}</strong>
      <p>{movimento.motivo}</p><time>{new Date(movimento.criadoEm).toLocaleString("pt-BR")}</time>
    </li>)}</ol>
  </section>;
}
