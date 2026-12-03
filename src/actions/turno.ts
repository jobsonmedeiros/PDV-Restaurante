"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction } from "@/actions/autenticacao";

export interface ResumoTurno {
  turno: {
    id: number;
    operadorNome: string;
    saldoInicialCentavos: number;
    status: "ABERTO" | "BLOQUEADO" | "FECHADO";
    abertoEm: string;
  } | null;
  totalVendasDinheiroCentavos: number;
  totalReforcosCentavos: number;
  totalSangriasCentavos: number;
  totalDevolucoesCentavos: number;
  dinheiroEsperadoCentavos: number;
  movimentacoes: Array<{
    id: number;
    tipo: "REFORCO" | "SANGRIA" | "DEVOLUCAO";
    valorCentavos: number;
    motivo: string;
    criadoEm: string;
  }>;
  produtosDia: Array<{
    id: number;
    nome: string;
    precoCentavos: number;
    disponivel: boolean;
  }>;
}

export async function obterResumoTurnoAction(): Promise<ResumoTurno> {
  const turnoAberto = await db.orm.public.TurnoCaixa
    .where({ status: "ABERTO" })
    .first();

  const produtos = await db.orm.public.Produto.where({ ativo: true }).all();
  const produtosDia = produtos.map((p) => ({
    id: p.id,
    nome: p.nome,
    precoCentavos: p.precoCentavos,
    disponivel: p.disponivel,
  }));

  if (!turnoAberto) {
    return {
      turno: null,
      totalVendasDinheiroCentavos: 0,
      totalReforcosCentavos: 0,
      totalSangriasCentavos: 0,
      totalDevolucoesCentavos: 0,
      dinheiroEsperadoCentavos: 0,
      movimentacoes: [],
      produtosDia,
    };
  }

  const operador = await db.orm.public.Usuario.where({ id: turnoAberto.operadorId }).first();
  const movs = await db.orm.public.MovimentacaoCaixa.where({ turnoId: turnoAberto.id }).all();
  const pagamentosDinheiro = await db.orm.public.Pagamento
    .where({ turnoId: turnoAberto.id, forma: "DINHEIRO" })
    .all();

  const totalVendasDinheiroCentavos = pagamentosDinheiro.reduce(
    (acc, p) => acc + p.valorCentavos,
    0
  );
  const totalReforcosCentavos = movs
    .filter((m) => m.tipo === "REFORCO")
    .reduce((acc, m) => acc + m.valorCentavos, 0);
  const totalSangriasCentavos = movs
    .filter((m) => m.tipo === "SANGRIA")
    .reduce((acc, m) => acc + m.valorCentavos, 0);
  const totalDevolucoesCentavos = movs
    .filter((m) => m.tipo === "DEVOLUCAO")
    .reduce((acc, m) => acc + m.valorCentavos, 0);

  const dinheiroEsperadoCentavos =
    turnoAberto.saldoInicialCentavos +
    totalVendasDinheiroCentavos +
    totalReforcosCentavos -
    totalSangriasCentavos -
    totalDevolucoesCentavos;

  return {
    turno: {
      id: turnoAberto.id,
      operadorNome: operador?.nome || "Operador",
      saldoInicialCentavos: turnoAberto.saldoInicialCentavos,
      status: turnoAberto.status as "ABERTO" | "BLOQUEADO" | "FECHADO",
      abertoEm: turnoAberto.abertoEm.toISOString(),
    },
    totalVendasDinheiroCentavos,
    totalReforcosCentavos,
    totalSangriasCentavos,
    totalDevolucoesCentavos,
    dinheiroEsperadoCentavos,
    movimentacoes: movs.map((m) => ({
      id: m.id,
      tipo: m.tipo as "REFORCO" | "SANGRIA" | "DEVOLUCAO",
      valorCentavos: m.valorCentavos,
      motivo: m.motivo,
      criadoEm: m.criadoEm.toISOString(),
    })),
    produtosDia,
  };
}
export async function abrirTurnoAction(
  saldoInicialCentavos: number
): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Apenas CAIXA ou GERENTE podem abrir o turno." };
  }

  if (!Number.isInteger(saldoInicialCentavos) || saldoInicialCentavos < 0) {
    return { sucesso: false, erro: "Informe um fundo de troco inicial válido (R$ 0,00 ou maior)." };
  }

  const jaAberto = await db.orm.public.TurnoCaixa.where({ status: "ABERTO" }).first();
  if (jaAberto) {
    return { sucesso: false, erro: "Já existe um turno de caixa aberto." };
  }

  await db.orm.public.TurnoCaixa.create({
    operadorId: sessao.id,
    saldoInicialCentavos,
    status: "ABERTO",
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: sessao.id,
    acao: "ABERTURA_TURNO",
    detalhes: `Turno aberto com fundo inicial de ${saldoInicialCentavos} centavos.`,
  });

  return { sucesso: true };
}

export async function registrarMovimentacaoCaixaAction(
  tipo: "REFORCO" | "SANGRIA",
  valorCentavos: number,
  motivo: string
): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Apenas CAIXA ou GERENTE podem movimentar o caixa." };
  }

  if (!Number.isInteger(valorCentavos) || valorCentavos <= 0) {
    return { sucesso: false, erro: "Informe um valor maior que zero." };
  }

  if (!motivo.trim()) {
    return { sucesso: false, erro: "O motivo da movimentação é obrigatório." };
  }

  const turnoAberto = await db.orm.public.TurnoCaixa.where({ status: "ABERTO" }).first();
  if (!turnoAberto) {
    return { sucesso: false, erro: "Não há turno aberto para registrar movimentação." };
  }

  await db.orm.public.MovimentacaoCaixa.create({
    turnoId: turnoAberto.id,
    tipo,
    valorCentavos,
    motivo: motivo.trim(),
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: sessao.id,
    acao: tipo,
    detalhes: `${tipo} de ${valorCentavos} centavos. Motivo: ${motivo.trim()}`,
  });

  return { sucesso: true };
}

export async function alternarDisponibilidadeProdutoAction(
  produtoId: number,
  disponivel: boolean
): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Sem permissão para alterar disponibilidade." };
  }

  await db.orm.public.Produto.where({ id: produtoId }).update({ disponivel });
  return { sucesso: true };
}

export async function fecharTurnoAction(
  saldoContadoCentavos: number
): Promise<{ sucesso: boolean; diferencaCentavos?: number; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Apenas CAIXA ou GERENTE podem fechar o turno." };
  }

  const resumo = await obterResumoTurnoAction();
  if (!resumo.turno) {
    return { sucesso: false, erro: "Nenhum turno aberto encontrado." };
  }

  const diferencaCentavos = saldoContadoCentavos - resumo.dinheiroEsperadoCentavos;

  await db.orm.public.TurnoCaixa.where({ id: resumo.turno.id }).update({
    saldoFinalCentavos: saldoContadoCentavos,
    status: "FECHADO",
    fechadoEm: new Date(),
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: sessao.id,
    acao: "FECHAMENTO_TURNO",
    detalhes: `Turno #${resumo.turno.id} fechado. Esperado: ${resumo.dinheiroEsperadoCentavos}, Contado: ${saldoContadoCentavos}, Diferença: ${diferencaCentavos}.`,
  });

  return { sucesso: true, diferencaCentavos };
}
