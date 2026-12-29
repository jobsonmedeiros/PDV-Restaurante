"use server";
import { db } from "@/prisma/db";
import { validarPinGerenteAction } from "@/actions/autenticacao";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional, calcularDinheiroEsperado } from "@/infrastructure/database/transacao";
import { obterTurnoAberto, registrarEventoComanda } from "@/infrastructure/database/comandas";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
export interface DadosReciboVenda {
  id: number;
  codigoDiario: string;
  numeroComandaPapel: string | null;
  nomeResponsavel: string;
  status: "ABERTA" | "FECHADA" | "CANCELADA";
  valorTotalCentavos: number;
  operadorNome: string;
  dataHoraFormatada: string;
  itens: Array<{
    id: number;
    nomeHistorico: string;
    quantidade: number;
    precoUnitarioCentavos: number;
    subtotalCentavos: number;
  }>;
  pagamentos: Array<{
    id: number;
    forma: string;
    valorCentavos: number;
  }>;
  eventosCedula: Array<{
    id: number;
    tipo: "RECEBI" | "DEVOLVI";
    valorCentavos: number;
  }>;
  totalRecebidoDinheiroCentavos: number;
  totalDevolvidoDinheiroCentavos: number;
  liquidoDinheiroCentavos: number;
  trocoCentavos: number;
}

export async function obterReciboVendaAction(
  comandaId: number
): Promise<{ sucesso: boolean; recibo?: DadosReciboVenda; erro?: string }> {
  await exigirSessao(["CAIXA", "GERENTE"]);
  validarInteiro(comandaId, "Venda");
  const comanda = await db.orm.public.Comanda.where({ id: comandaId }).first();
  if (!comanda) {
    return { sucesso: false, erro: "Venda não encontrada no banco de dados." };
  }

  const operador = await db.orm.public.Usuario.where({ id: comanda.criadoPorId }).first();
  const todosItens = await db.orm.public.ItemComanda.where({ comandaId: comanda.id }).all();
  const itensAtivos = todosItens
    .filter((i) => !i.cancelado)
    .map((i) => ({
      id: i.id,
      nomeHistorico: i.nomeHistorico,
      quantidade: i.quantidade,
      precoUnitarioCentavos: i.precoUnitarioCentavos,
      subtotalCentavos: i.subtotalCentavos,
    }));

  const pagamentos = await db.orm.public.Pagamento.where({ comandaId: comanda.id }).all();
  const todosEventos = pagamentos.length ? await db.orm.public.EventoCedula.where(e => e.pagamentoId.in(pagamentos.map(p => p.id))).orderBy(e => e.id.asc()).all() : [];
  const idsPagamentos = new Set(pagamentos.map((p) => p.id));

  const eventosCedula = todosEventos
    .filter((e) => idsPagamentos.has(e.pagamentoId))
    .map((e) => ({
      id: e.id,
      tipo: e.tipo as "RECEBI" | "DEVOLVI",
      valorCentavos: e.valorCentavos,
    }));

  const movimentacoesNotas = eventosCedula.map((evento) => ({
    ...evento,
    id: String(evento.id),
  }));
  const pagamentosEletronicos = pagamentos.flatMap((pagamento) =>
    pagamento.forma === "DINHEIRO"
      ? []
      : [{
          id: String(pagamento.id),
          forma: pagamento.forma,
          valorCentavos: pagamento.valorCentavos,
        }],
  );
  const totalRecebido = CalculadoraFinanceira.calcularTotalRecebidoDinheiroCentavos(movimentacoesNotas);
  const totalDevolvido = CalculadoraFinanceira.calcularTotalDevolvidoDinheiroCentavos(movimentacoesNotas);
  const liquidoDinheiro = CalculadoraFinanceira.calcularLiquidoDinheiroCentavos(movimentacoesNotas);
  const trocoCentavos = CalculadoraFinanceira.calcularTrocoCentavos(
    comanda.valorTotalCentavos,
    pagamentosEletronicos,
    movimentacoesNotas,
  );
  const dt = comanda.fechadaEm || comanda.abertaEm;

  return {
    sucesso: true,
    recibo: {
      id: comanda.id,
      codigoDiario: comanda.codigoDiario,
      numeroComandaPapel: comanda.numeroComandaPapel,
      nomeResponsavel: comanda.nomeResponsavel,
      status: comanda.status as "ABERTA" | "FECHADA" | "CANCELADA",
      valorTotalCentavos: comanda.valorTotalCentavos,
      operadorNome: operador?.nome || "Caixa",
      dataHoraFormatada: dt.toLocaleString("pt-BR"),
      itens: itensAtivos,
      pagamentos: pagamentos.map((p) => ({
        id: p.id,
        forma: p.forma,
        valorCentavos: p.valorCentavos,
      })),
      eventosCedula,
      totalRecebidoDinheiroCentavos: totalRecebido,
      totalDevolvidoDinheiroCentavos: totalDevolvido,
      liquidoDinheiroCentavos: liquidoDinheiro,
      trocoCentavos,
    },
  };
}

export async function registrarDevolucaoVendaAction(dados: { comandaId: number; motivo: string; pinGerente: string }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(dados.comandaId, "Venda");
    const motivo = validarTexto(dados.motivo, "motivo da devolução", 500);
    const autorizacao = await validarPinGerenteAction(dados.pinGerente);
    if (!autorizacao.valido || !autorizacao.gerente) throw new ErroRegra("PIN inválido ou limite de tentativas atingido.");
    const gerente = autorizacao.gerente;
    return transacaoOperacional(async transacao => {
      const comanda = await transacao.orm.public.Comanda.where({ id: dados.comandaId }).first();
      if (!comanda || comanda.status !== "FECHADA") throw new ErroRegra("A venda precisa estar paga e ainda não estornada.");
      const turno = await obterTurnoAberto(transacao);
      const pagamentos = await transacao.orm.public.Pagamento.where({ comandaId: comanda.id }).all();
      const dinheiro = pagamentos.filter(p => p.forma === "DINHEIRO").reduce((soma, p) => soma + p.valorCentavos, 0);
      const saldo = await calcularDinheiroEsperado(transacao, turno.id, turno.saldoInicialCentavos);
      if (dinheiro > saldo) throw new ErroRegra("Saldo insuficiente na gaveta para a devolução. Registre um reforço primeiro.");
      if (dinheiro > 0) await transacao.orm.public.MovimentacaoCaixa.create({ turnoId: turno.id, tipo: "DEVOLUCAO", valorCentavos: dinheiro, motivo: "Estorno " + comanda.codigoDiario + ": " + motivo });
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({ status: "CANCELADA", versao: comanda.versao + 1 });
      await registrarEventoComanda(transacao, operador.id, "DEVOLUCAO_VENDA", { comandaId: comanda.id, codigo: comanda.codigoDiario,
        gerenteId: gerente.id, motivo, totalCentavos: comanda.valorTotalCentavos, dinheiroCentavos: dinheiro,
        pagamentos: pagamentos.map(p => ({ forma: p.forma, valorCentavos: p.valorCentavos })), confirmacao: "ESTORNO_MANUAL_CONFIRMADO" });
      return { sucesso: true as const };
    });
  });
}
