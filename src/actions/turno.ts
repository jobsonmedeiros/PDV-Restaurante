"use server";
import { db } from "@/prisma/db";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional, calcularDinheiroEsperado } from "@/infrastructure/database/transacao";
import { obterTurnoAberto, registrarEventoComanda } from "@/infrastructure/database/comandas";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";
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
  await exigirSessao(["CAIXA", "GERENTE"]);
  return transacaoOperacional(async transacao => {
    const turno = await transacao.orm.public.TurnoCaixa.where(t => t.status.in(["ABERTO", "BLOQUEADO"])).first();
    const produtos = await transacao.orm.public.Produto.where({ ativo: true }).all();
    const produtosDia = produtos.map(p => ({ id: p.id, nome: p.nome, precoCentavos: p.precoCentavos, disponivel: p.disponivel }));
    if (!turno) return { turno: null, totalVendasDinheiroCentavos: 0, totalReforcosCentavos: 0, totalSangriasCentavos: 0,
      totalDevolucoesCentavos: 0, dinheiroEsperadoCentavos: 0, movimentacoes: [], produtosDia };
    const operador = await transacao.orm.public.Usuario.where({ id: turno.operadorId }).first();
    const movimentos = await transacao.orm.public.MovimentacaoCaixa.where({ turnoId: turno.id }).orderBy(m => m.id.asc()).all();
    const pagamentos = await transacao.orm.public.Pagamento.where({ turnoId: turno.id, forma: "DINHEIRO" }).all();
    const somar = (tipo: string) => movimentos.filter(m => m.tipo === tipo).reduce((soma, movimento) => soma + movimento.valorCentavos, 0);
    return { turno: { id: turno.id, operadorNome: operador?.nome ?? "Operador", saldoInicialCentavos: turno.saldoInicialCentavos, status: turno.status, abertoEm: turno.abertoEm.toISOString() },
      totalVendasDinheiroCentavos: pagamentos.reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0),
      totalReforcosCentavos: somar("REFORCO"), totalSangriasCentavos: somar("SANGRIA"), totalDevolucoesCentavos: somar("DEVOLUCAO"),
      dinheiroEsperadoCentavos: await calcularDinheiroEsperado(transacao, turno.id, turno.saldoInicialCentavos),
      movimentacoes: movimentos.map(m => ({ ...m, criadoEm: m.criadoEm.toISOString() })), produtosDia };
  });
}

export async function abrirTurnoAction(saldoInicialCentavos: number) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(saldoInicialCentavos, "Fundo inicial", 0);
    return transacaoOperacional(async transacao => {
      const existente = await transacao.orm.public.TurnoCaixa.where(t => t.status.in(["ABERTO", "BLOQUEADO"])).first();
      if (existente) throw new ErroRegra("Já existe um turno aberto ou bloqueado.");
      const turno = await transacao.orm.public.TurnoCaixa.create({ operadorId: operador.id, saldoInicialCentavos, status: "ABERTO" });
      await registrarEventoComanda(transacao, operador.id, "ABERTURA_TURNO", { turnoId: turno.id, saldoInicialCentavos });
      return { sucesso: true as const };
    });
  });
}

export async function registrarMovimentacaoCaixaAction(tipo: "REFORCO" | "SANGRIA", valorCentavos: number, motivo: string) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(valorCentavos, "Valor");
    const motivoValido = validarTexto(motivo, "motivo", 500);
    if (!["REFORCO", "SANGRIA"].includes(tipo)) throw new ErroRegra("Movimentação inválida.");
    return transacaoOperacional(async transacao => {
      const turno = await obterTurnoAberto(transacao);
      const disponivel = await calcularDinheiroEsperado(transacao, turno.id, turno.saldoInicialCentavos);
      if (tipo === "SANGRIA" && valorCentavos > disponivel) throw new ErroRegra("A sangria supera o saldo disponível em dinheiro.");
      if (tipo === "REFORCO") validarInteiro(disponivel + valorCentavos, "Saldo do caixa", 0);
      await transacao.orm.public.MovimentacaoCaixa.create({ turnoId: turno.id, tipo, valorCentavos, motivo: motivoValido });
      await registrarEventoComanda(transacao, operador.id, tipo, { turnoId: turno.id, valorCentavos, motivo: motivoValido });
      return { sucesso: true as const };
    });
  });
}

export async function alternarDisponibilidadeProdutoAction(produtoId: number, disponivel: boolean) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(produtoId, "Produto");
    if (typeof disponivel !== "boolean") throw new ErroRegra("Disponibilidade inválida.");
    return transacaoOperacional(async transacao => {
      const produto = await transacao.orm.public.Produto.where({ id: produtoId, ativo: true }).first();
      if (!produto) throw new ErroRegra("Produto indisponível.");
      await transacao.orm.public.Produto.where({ id: produtoId }).update({ disponivel });
      await registrarEventoComanda(transacao, operador.id, "DISPONIBILIDADE_PRODUTO", { produtoId, disponivel });
      return { sucesso: true as const };
    });
  });
}

export async function alterarBloqueioTurnoAction(bloqueado: boolean) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]);
    if (typeof bloqueado !== "boolean") throw new ErroRegra("Bloqueio inválido.");
    return transacaoOperacional(async transacao => {
      const turno = await transacao.orm.public.TurnoCaixa.where(t => t.status.in(["ABERTO", "BLOQUEADO"])).first();
      if (!turno) throw new ErroRegra("Não há turno para bloquear.");
      await transacao.orm.public.TurnoCaixa.where({ id: turno.id }).update({ status: bloqueado ? "BLOQUEADO" : "ABERTO" });
      await registrarEventoComanda(transacao, operador.id, "BLOQUEIO_TURNO", { turnoId: turno.id, bloqueado });
      return { sucesso: true as const };
    });
  });
}

export async function fecharTurnoAction(saldoContadoCentavos: number) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(saldoContadoCentavos, "Saldo contado", 0);
    return transacaoOperacional(async transacao => {
      const turno = await transacao.orm.public.TurnoCaixa.where(t => t.status.in(["ABERTO", "BLOQUEADO"])).first();
      if (!turno) throw new ErroRegra("Nenhum turno aberto.");
      const pendente = await transacao.orm.public.Comanda.where({ turnoId: turno.id, status: "ABERTA" }).first();
      if (pendente) throw new ErroRegra("Encerre todas as comandas antes de fechar o turno.");
      const esperado = await calcularDinheiroEsperado(transacao, turno.id, turno.saldoInicialCentavos);
      const diferencaCentavos = saldoContadoCentavos - esperado;
      await transacao.orm.public.TurnoCaixa.where({ id: turno.id }).update({ status: "FECHADO", saldoFinalCentavos: saldoContadoCentavos, fechadoEm: new Date() });
      await registrarEventoComanda(transacao, operador.id, "FECHAMENTO_TURNO", { turnoId: turno.id, esperado, contado: saldoContadoCentavos, diferencaCentavos });
      return { sucesso: true as const, diferencaCentavos };
    });
  });
}
