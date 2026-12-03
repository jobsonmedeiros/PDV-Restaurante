"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction, validarPinGerenteAction } from "@/actions/autenticacao";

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
  itens: ItemComandaResumo[];
}

function gerarPrefixoDataLocal(data = new Date()): string {
  const ano = String(data.getFullYear()).slice(-2);
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}${mes}${dia}`;
}

export async function gerarCodigoDiarioAtomico(): Promise<string> {
  const prefixo = gerarPrefixoDataLocal();
  const comandasHoje = await db.orm.public.Comanda.all();
  const sequenciasHoje = comandasHoje
    .filter((c) => c.codigoDiario.startsWith(`${prefixo}-`))
    .map((c) => parseInt(c.codigoDiario.split("-")[1] || "0", 10))
    .filter((n) => !isNaN(n));

  const proximoNumero = (sequenciasHoje.length > 0 ? Math.max(...sequenciasHoje) : 0) + 1;
  return `${prefixo}-${String(proximoNumero).padStart(4, "0")}`;
}

export async function listarComandasAbertasPainelAction(): Promise<ComandaPainelResumo[]> {
  const comandas = await db.orm.public.Comanda.where({ status: "ABERTA" }).all();
  const mesas = await db.orm.public.Mesa.all();
  const usuarios = await db.orm.public.Usuario.all();
  const todosItens = await db.orm.public.ItemComanda.all();

  const mapaMesas = new Map(mesas.map((m) => [m.id, m.numero]));
  const mapaUsuarios = new Map(usuarios.map((u) => [u.id, u.nome]));

  return comandas.map((c) => {
    const itensDaComanda = todosItens
      .filter((i) => i.comandaId === c.id)
      .map((i) => ({
        id: i.id,
        produtoId: i.produtoId,
        nomeHistorico: i.nomeHistorico,
        quantidade: i.quantidade,
        precoUnitarioCentavos: i.precoUnitarioCentavos,
        subtotalCentavos: i.subtotalCentavos,
        observacao: i.observacao,
        entregue: i.entregue,
        cancelado: i.cancelado,
        autorId: i.autorId,
        autorNome: mapaUsuarios.get(i.autorId) || "Colaborador",
        criadoEm: i.criadoEm.toISOString(),
      }));

    return {
      id: c.id,
      codigoDiario: c.codigoDiario,
      numeroComandaPapel: c.numeroComandaPapel,
      numeroMesa: c.mesaId ? mapaMesas.get(c.mesaId) || null : null,
      nomeResponsavel: c.nomeResponsavel,
      status: c.status as "ABERTA" | "FECHADA" | "CANCELADA",
      valorTotalCentavos: c.valorTotalCentavos,
      abertaEm: c.abertaEm.toISOString(),
      itens: itensDaComanda,
    };
  });
}
export async function abrirComandaAction(dados: {
  numeroMesa: number | null;
  nomeResponsavel: string;
  numeroComandaPapel?: string;
}): Promise<{ sucesso: boolean; comandaId?: number; codigoDiario?: string; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao) {
    return { sucesso: false, erro: "Faça login antes de abrir uma comanda." };
  }

  const turnoAberto = await db.orm.public.TurnoCaixa.where({ status: "ABERTO" }).first();
  if (!turnoAberto) {
    return { sucesso: false, erro: "O caixa precisa abrir o turno antes de lançar comandas." };
  }

  const config = await db.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
  const totalMesas = config?.totalMesas || 15;

  let mesaId: number | null = null;
  if (dados.numeroMesa !== null) {
    if (!Number.isInteger(dados.numeroMesa) || dados.numeroMesa < 1 || dados.numeroMesa > totalMesas) {
      return { sucesso: false, erro: `Mesa inválida: informe um número entre 1 e ${totalMesas}.` };
    }
    let mesa = await db.orm.public.Mesa.where({ numero: dados.numeroMesa }).first();
    if (!mesa) {
      mesa = await db.orm.public.Mesa.create({ numero: dados.numeroMesa, ativa: true });
    }
    mesaId = mesa.id;
  }

  const codigoDiario = await gerarCodigoDiarioAtomico();
  const nova = await db.orm.public.Comanda.create({
    codigoDiario,
    numeroComandaPapel: dados.numeroComandaPapel?.trim() || null,
    mesaId,
    turnoId: turnoAberto.id,
    criadoPorId: sessao.id,
    nomeResponsavel: dados.nomeResponsavel.trim() || (dados.numeroMesa ? `Mesa ${dados.numeroMesa}` : "Balcão"),
    status: "ABERTA",
    valorTotalCentavos: 0,
  });

  return { sucesso: true, comandaId: nova.id, codigoDiario };
}

export async function lancarItemComandaAction(dados: {
  comandaId: number;
  produtoId: number;
  quantidade: number;
  observacao?: string;
}): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao) {
    return { sucesso: false, erro: "Sessão expirada. Faça login novamente." };
  }

  const produto = await db.orm.public.Produto.where({ id: dados.produtoId }).first();
  if (!produto || !produto.ativo || !produto.disponivel) {
    return { sucesso: false, erro: "Este item está esgotado ou indisponível no momento." };
  }

  const comanda = await db.orm.public.Comanda.where({ id: dados.comandaId }).first();
  if (!comanda || comanda.status !== "ABERTA") {
    return { sucesso: false, erro: "Comanda não encontrada ou já encerrada." };
  }

  const qtd = Math.max(1, Math.floor(dados.quantidade));
  const subtotal = produto.precoCentavos * qtd;

  await db.orm.public.ItemComanda.create({
    comandaId: comanda.id,
    produtoId: produto.id,
    nomeHistorico: produto.nome,
    quantidade: qtd,
    precoUnitarioCentavos: produto.precoCentavos,
    subtotalCentavos: subtotal,
    observacao: dados.observacao?.trim() || null,
    entregue: false,
    cancelado: false,
    autorId: sessao.id,
  });

  await db.orm.public.Comanda.where({ id: comanda.id }).update({
    valorTotalCentavos: comanda.valorTotalCentavos + subtotal,
  });

  return { sucesso: true };
}

export async function marcarItemEntregueAction(
  itemId: number
): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao) return { sucesso: false, erro: "Não autenticado." };

  const item = await db.orm.public.ItemComanda.where({ id: itemId }).first();
  if (!item || item.cancelado) return { sucesso: false, erro: "Item inválido." };

  await db.orm.public.ItemComanda.where({ id: itemId }).update({
    entregue: true,
    entreguePorId: sessao.id,
  });

  return { sucesso: true };
}

export async function cancelarItemComandaAction(
  itemId: number,
  pinGerente?: string
): Promise<{ sucesso: boolean; exigePinGerente?: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao) return { sucesso: false, erro: "Não autenticado." };

  const item = await db.orm.public.ItemComanda.where({ id: itemId }).first();
  if (!item || item.cancelado) return { sucesso: false, erro: "Item já cancelado." };

  const eAutor = item.autorId === sessao.id;
  const eGerenteLogado = sessao.perfil === "GERENTE";

  if (!eAutor && !eGerenteLogado) {
    if (!pinGerente) {
      return {
        sucesso: false,
        exigePinGerente: true,
        erro: "Item lançado por outro colaborador. Informe o PIN do Gerente para cancelar.",
      };
    }
    const validacao = await validarPinGerenteAction(pinGerente);
    if (!validacao.valido) {
      return { sucesso: false, exigePinGerente: true, erro: "PIN do Gerente incorreto." };
    }
  }

  await db.orm.public.ItemComanda.where({ id: itemId }).update({
    cancelado: true,
    canceladoPorId: sessao.id,
  });

  const comanda = await db.orm.public.Comanda.where({ id: item.comandaId }).first();
  if (comanda) {
    await db.orm.public.Comanda.where({ id: comanda.id }).update({
      valorTotalCentavos: Math.max(0, comanda.valorTotalCentavos - item.subtotalCentavos),
    });
  }

  await db.orm.public.LogAuditoria.create({
    usuarioId: sessao.id,
    acao: "CANCELAMENTO_ITEM",
    detalhes: `Item #${item.id} (${item.nomeHistorico}) cancelado na comanda #${item.comandaId}.`,
  });

  return { sucesso: true };
}
