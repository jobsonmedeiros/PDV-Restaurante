"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction, validarPinGerenteAction } from "@/actions/autenticacao";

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
  const todosEventos = await db.orm.public.EventoCedula.all();
  const idsPagamentos = new Set(pagamentos.map((p) => p.id));

  const eventosCedula = todosEventos
    .filter((e) => idsPagamentos.has(e.pagamentoId))
    .map((e) => ({
      id: e.id,
      tipo: e.tipo as "RECEBI" | "DEVOLVI",
      valorCentavos: e.valorCentavos,
    }));

  const totalRecebido = eventosCedula
    .filter((e) => e.tipo === "RECEBI")
    .reduce((acc, e) => acc + e.valorCentavos, 0);
  const totalDevolvido = eventosCedula
    .filter((e) => e.tipo === "DEVOLVI")
    .reduce((acc, e) => acc + e.valorCentavos, 0);
  const liquidoDinheiro = totalRecebido - totalDevolvido;

  const totalEletronico = pagamentos
    .filter((p) => p.forma !== "DINHEIRO")
    .reduce((acc, p) => acc + p.valorCentavos, 0);

  const trocoCentavos = Math.max(0, totalEletronico + liquidoDinheiro - comanda.valorTotalCentavos);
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
export async function registrarDevolucaoVendaAction(dados: {
  comandaId: number;
  motivo: string;
  pinGerente: string;
}): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Apenas CAIXA ou GERENTE podem registrar devoluções." };
  }

  if (!dados.motivo.trim()) {
    return { sucesso: false, erro: "Informe o motivo da devolução/estorno." };
  }

  const validacao = await validarPinGerenteAction(dados.pinGerente);
  if (!validacao.valido || !validacao.gerente) {
    return { sucesso: false, erro: "PIN do Gerente incorreto." };
  }

  const comanda = await db.orm.public.Comanda.where({ id: dados.comandaId }).first();
  if (!comanda || comanda.status === "CANCELADA") {
    return { sucesso: false, erro: "Comanda não encontrada ou já cancelada." };
  }

  const turnoAberto = await db.orm.public.TurnoCaixa.where({ status: "ABERTO" }).first();
  if (!turnoAberto) {
    return { sucesso: false, erro: "Abra um turno de caixa antes de estornar uma venda." };
  }

  const pagamentos = await db.orm.public.Pagamento.where({ comandaId: comanda.id }).all();
  const totalDinheiroLiquido = pagamentos
    .filter((p) => p.forma === "DINHEIRO")
    .reduce((acc, p) => acc + p.valorCentavos, 0);

  if (totalDinheiroLiquido > 0) {
    await db.orm.public.MovimentacaoCaixa.create({
      turnoId: turnoAberto.id,
      tipo: "DEVOLUCAO",
      valorCentavos: totalDinheiroLiquido,
      motivo: `Estorno ${comanda.codigoDiario}: ${dados.motivo.trim()}`,
    });
  }

  await db.orm.public.Comanda.where({ id: comanda.id }).update({
    status: "CANCELADA",
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: validacao.gerente.id,
    acao: "DEVOLUCAO_VENDA",
    detalhes: `Venda ${comanda.codigoDiario} cancelada/estornada por ${validacao.gerente.nome}. Motivo: ${dados.motivo.trim()}`,
  });

  return { sucesso: true };
}
