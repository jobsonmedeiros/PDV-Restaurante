import { db } from "../src/prisma/db";
try {
  const comandas = await db.orm.public.Comanda.all();
  const itens = await db.orm.public.ItemComanda.all();
  const pagamentos = await db.orm.public.Pagamento.all();
  let totaisDivergentes = 0, pagamentosDivergentes = 0;
  for (const comanda of comandas) {
    const totalItens = itens.filter(item => item.comandaId === comanda.id && !item.cancelado).reduce((soma, item) => soma + item.subtotalCentavos, 0);
    if (totalItens !== comanda.valorTotalCentavos) totaisDivergentes++;
    if (comanda.status === "FECHADA") {
      const totalPago = pagamentos.filter(pagamento => pagamento.comandaId === comanda.id).reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0);
      if (totalPago !== comanda.valorTotalCentavos) pagamentosDivergentes++;
    }
  }
  const turnos = await db.orm.public.TurnoCaixa.where(turno => turno.status.in(["ABERTO", "BLOQUEADO"])).all();
  console.log(JSON.stringify({ comandasVerificadas: comandas.length, totaisDivergentes, pagamentosDivergentes, turnosEmOperacao: turnos.length }));
  if (totaisDivergentes || pagamentosDivergentes || turnos.length > 1) process.exitCode = 1;
} finally { await db.close(); }
