"use server";
import { db } from "@/prisma/db";
import { validarPinGerenteAction } from "@/actions/autenticacao";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { gerarCodigoDiario, obterTurnoAberto, registrarEventoComanda, validarMesa } from "@/infrastructure/database/comandas";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";

export interface ItemComandaResumo {
  id: number;
  produtoId: number;
  nomeHistorico: string;
  quantidade: number;
  precoUnitarioCentavos: number;
  subtotalCentavos: number;
  observacao: string | null;
  entregue: boolean;
  cancelado: boolean;
  autorId: number;
  autorNome: string;
  quantidadeEntregue: number;
  entregueEm: string | null;
  criadoEm: string;
}

export interface ComandaPainelResumo {
  id: number;
  codigoDiario: string;
  numeroComandaPapel: string | null;
  numeroMesa: number | null;
  nomeResponsavel: string;
  status: "ABERTA" | "FECHADA" | "CANCELADA";
  valorTotalCentavos: number;
  abertaEm: string;
  versao: number;
  itens: ItemComandaResumo[];
}


export async function listarComandasAbertasPainelAction(): Promise<ComandaPainelResumo[]> {
  await exigirSessao();
  const comandas = await db.orm.public.Comanda.where({ status: "ABERTA" }).orderBy(c => c.id.asc()).all();
  if (!comandas.length) return [];
  const mesas = await db.orm.public.Mesa.all();
  const usuarios = await db.orm.public.Usuario.select("id", "nome").all();
  const ids = comandas.map(c => c.id);
  const itens = await db.orm.public.ItemComanda.where(i => i.comandaId.in(ids)).orderBy(i => i.id.asc()).all();
  return comandas.map(c => ({ ...c, numeroMesa: mesas.find(m => m.id === c.mesaId)?.numero ?? null,
    status: c.status, abertaEm: c.abertaEm.toISOString(),
    itens: itens.filter(i => i.comandaId === c.id).map(i => ({ ...i, autorNome: i.autorNome || usuarios.find(u => u.id === i.autorId)?.nome || "Colaborador",
      quantidadeEntregue: i.entregue ? i.quantidade : i.quantidadeEntregue,
      entregueEm: i.entregueEm?.toISOString() ?? null, criadoEm: i.criadoEm.toISOString() })) }));
}

export async function abrirComandaAction(dados: { numeroMesa: number | null; nomeResponsavel: string; numeroComandaPapel?: string }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA", "GARCOM", "BUFE"]);
    const nome = validarTexto(dados.nomeResponsavel, "nome do responsável", 100);
    return transacaoOperacional(async transacao => {
      const configuracao = await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
      if (configuracao!.modoOperacao !== "PEDIDOS_SALAO") throw new ErroRegra("O restaurante está no modo Comanda de Papel. Registre a venda no PDV.");
      const turno = await obterTurnoAberto(transacao);
      const mesaId = await validarMesa(transacao, dados.numeroMesa);
      const comanda = await transacao.orm.public.Comanda.create({ codigoDiario: await gerarCodigoDiario(transacao),
        mesaId, turnoId: turno.id, criadoPorId: operador.id, nomeResponsavel: nome, status: "ABERTA", valorTotalCentavos: 0 });
      await registrarEventoComanda(transacao, operador.id, "ABERTURA_COMANDA", { comandaId: comanda.id, codigo: comanda.codigoDiario, mesa: dados.numeroMesa, responsavel: nome });
      return { sucesso: true as const, comandaId: comanda.id, codigoDiario: comanda.codigoDiario };
    });
  });
}

export async function lancarItemComandaAction(dados: { comandaId: number; produtoId: number; quantidade: number; observacao?: string }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA", "GARCOM", "BUFE"]);
    validarInteiro(dados.comandaId, "Comanda"); validarInteiro(dados.produtoId, "Produto"); validarInteiro(dados.quantidade, "Quantidade", 1, 10000);
    const observacao = dados.observacao === undefined || dados.observacao === "" ? null : validarTexto(dados.observacao, "observação", 500);
    return transacaoOperacional(async transacao => {
      const turno = await obterTurnoAberto(transacao);
      const comanda = await transacao.orm.public.Comanda.where({ id: dados.comandaId, status: "ABERTA", turnoId: turno.id }).first();
      if (!comanda) throw new ErroRegra("Comanda encerrada ou indisponível.");
      const produto = await transacao.orm.public.Produto.where({ id: dados.produtoId, ativo: true, disponivel: true }).first();
      if (!produto) throw new ErroRegra("Produto indisponível.");
      const categoria = await transacao.orm.public.CategoriaProduto.where({ id: produto.categoriaId, ativa: true }).first();
      if (!categoria) throw new ErroRegra("Categoria indisponível.");
      const subtotal = produto.precoCentavos * dados.quantidade;
      validarInteiro(subtotal, "Subtotal"); validarInteiro(comanda.valorTotalCentavos + subtotal, "Total");
      const item = await transacao.orm.public.ItemComanda.create({ comandaId: comanda.id, produtoId: produto.id,
        nomeHistorico: produto.nome, quantidade: dados.quantidade, precoUnitarioCentavos: produto.precoCentavos,
        subtotalCentavos: subtotal, observacao, autorId: operador.id, autorNome: operador.nome });
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({ valorTotalCentavos: comanda.valorTotalCentavos + subtotal, versao: comanda.versao + 1 });
      await registrarEventoComanda(transacao, operador.id, "INCLUSAO_ITEM", { comandaId: comanda.id, codigo: comanda.codigoDiario, mesaId: comanda.mesaId,
        responsavel: comanda.nomeResponsavel, itemId: item.id, produto: produto.nome, quantidade: item.quantidade, autor: operador.nome });
      return { sucesso: true as const };
    });
  });
}

export async function marcarItemEntregueAction(itemId: number, quantidade?: number) {
  return executarAcao(async () => {
    const operador = await exigirSessao(); validarInteiro(itemId, "Item");
    return transacaoOperacional(async transacao => {
      const turno = await obterTurnoAberto(transacao);
      const item = await transacao.orm.public.ItemComanda.where({ id: itemId, cancelado: false }).first();
      if (!item || item.entregue) throw new ErroRegra("Item indisponível ou já entregue.");
      const comanda = await transacao.orm.public.Comanda.where({ id: item.comandaId, status: "ABERTA", turnoId: turno.id }).first();
      if (!comanda) throw new ErroRegra("Comanda encerrada.");
      const entrega = quantidade ?? item.quantidade - item.quantidadeEntregue;
      validarInteiro(entrega, "Quantidade entregue", 1, item.quantidade - item.quantidadeEntregue);
      const quantidadeEntregue = item.quantidadeEntregue + entrega;
      await transacao.orm.public.ItemComanda.where({ id: item.id }).update({ quantidadeEntregue,
        entregue: quantidadeEntregue === item.quantidade, entreguePorId: operador.id, entregueEm: new Date() });
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({ versao: comanda.versao + 1 });
      await registrarEventoComanda(transacao, operador.id, "ENTREGA_ITEM", { comandaId: comanda.id, codigo: comanda.codigoDiario,
        itemId: item.id, produto: item.nomeHistorico, quantidade: entrega, autor: operador.nome });
      return { sucesso: true as const };
    });
  });
}

export async function cancelarItemComandaAction(itemId: number, pinGerente?: string) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA", "GARCOM", "BUFE"]); validarInteiro(itemId, "Item");
    const itemAnterior = await db.orm.public.ItemComanda.where({ id: itemId }).first();
    if (!itemAnterior) throw new ErroRegra("Item inexistente.");
    let gerenteId: number | null = null;
    if (itemAnterior.autorId !== operador.id) {
      if (!pinGerente) return { sucesso: false as const, exigePinGerente: true, erro: "Informe o PIN do gerente para remover o item de outro colaborador." };
      const autorizacao = await validarPinGerenteAction(pinGerente);
      if (!autorizacao.valido || !autorizacao.gerente) return { sucesso: false as const, exigePinGerente: true, erro: "PIN inválido ou limite de tentativas atingido." };
      gerenteId = autorizacao.gerente.id;
    }
    return transacaoOperacional(async transacao => {
      const turno = await obterTurnoAberto(transacao);
      const item = await transacao.orm.public.ItemComanda.where({ id: itemId, cancelado: false }).first();
      if (!item) throw new ErroRegra("Item já cancelado.");
      const comanda = await transacao.orm.public.Comanda.where({ id: item.comandaId, status: "ABERTA", turnoId: turno.id }).first();
      if (!comanda) throw new ErroRegra("Venda encerrada. Use a devolução com PIN do gerente.");
      await transacao.orm.public.ItemComanda.where({ id: item.id }).update({ cancelado: true, canceladoPorId: operador.id });
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({ valorTotalCentavos: comanda.valorTotalCentavos - item.subtotalCentavos, versao: comanda.versao + 1 });
      await registrarEventoComanda(transacao, operador.id, "CANCELAMENTO_ITEM", { comandaId: comanda.id, codigo: comanda.codigoDiario, mesaId: comanda.mesaId,
        responsavel: comanda.nomeResponsavel, itemId: item.id, produto: item.nomeHistorico, quantidade: item.quantidade, autor: operador.nome, gerenteId });
      return { sucesso: true as const };
    });
  });
}

export async function listarEventosComandasAction() {
  await exigirSessao();
  const eventos = await db.orm.public.LogAuditoria.where(log => log.acao.in(["INCLUSAO_ITEM", "CANCELAMENTO_ITEM", "ENTREGA_ITEM", "ABERTURA_COMANDA"]))
    .orderBy(log => log.id.desc()).limit(50).all();
  return eventos.map(evento => ({ ...evento, criadoEm: evento.criadoEm.toISOString() }));
}
