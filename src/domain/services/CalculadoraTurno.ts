export interface MovimentoTurno { tipo: "REFORCO" | "SANGRIA" | "DEVOLUCAO"; valorCentavos: number }
export function calcularDinheiroTurno(fundoCentavos: number, pagamentos: readonly { valorCentavos: number }[], movimentos: readonly MovimentoTurno[]): number {
  return fundoCentavos + pagamentos.reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0)
    + movimentos.reduce((soma, movimento) => soma + (movimento.tipo === "REFORCO" ? 1 : -1) * movimento.valorCentavos, 0);
}
