import { db } from "@/prisma/db";

export type Transacao = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Serializa mutações inclusive entre processos; PostgreSQL libera o bloqueio no commit/rollback. */
export async function transacaoOperacional<T>(executar: (transacao: Transacao) => Promise<T>): Promise<T> {
  return db.transaction(async (transacao) => {
    const configuracao = await transacao.orm.public.ConfiguracaoRestaurante
      .where({ id: 1 }).forNoKeyUpdate().first();
    if (!configuracao) throw new Error("Configure o restaurante antes de operar.");
    return executar(transacao);
  });
}

export async function calcularDinheiroEsperado(transacao: Transacao, turnoId: number, fundo: number) {
  const pagamentos = await transacao.orm.public.Pagamento.where({ turnoId, forma: "DINHEIRO" }).all();
  const movimentos = await transacao.orm.public.MovimentacaoCaixa.where({ turnoId }).all();
  return fundo + pagamentos.reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0)
    + movimentos.reduce((soma, movimento) => soma + (movimento.tipo === "REFORCO" ? 1 : -1) * movimento.valorCentavos, 0);
}
