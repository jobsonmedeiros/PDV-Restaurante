"use server";
import { db } from "@/prisma/db";
import { validarPinGerenteAction } from "@/actions/autenticacao";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { obterTurnoAberto, registrarEventoComanda } from "@/infrastructure/database/comandas";
import { validarInteiro } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { AbrirComandaUseCase } from "@/application/use-cases/AbrirComandaUseCase";
import { LancarItemComandaUseCase } from "@/application/use-cases/LancarItemComandaUseCase";
import { CancelarItemComandaUseCase } from "@/application/use-cases/CancelarItemComandaUseCase";
import { RepositorioComandas } from "@/infrastructure/database/RepositorioComandas";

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
    return new AbrirComandaUseCase(new RepositorioComandas()).executar({
      numeroMesa: dados.numeroMesa,
      nomeResponsavel: dados.nomeResponsavel,
      operadorId: operador.id,
      operadorNome: operador.nome,
    });
  });
}

export async function lancarItemComandaAction(dados: { comandaId: number; produtoId: number; quantidade: number; observacao?: string }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA", "GARCOM", "BUFE"]);
    return new LancarItemComandaUseCase(new RepositorioComandas()).executar({
      ...dados,
      operadorId: operador.id,
      operadorNome: operador.nome,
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
    const operador = await exigirSessao(["GERENTE", "CAIXA", "GARCOM", "BUFE"]);
    return new CancelarItemComandaUseCase(new RepositorioComandas(), {
      validar: async (pin) => {
        const autorizacao = await validarPinGerenteAction(pin);
        return autorizacao.valido && autorizacao.gerente ? autorizacao.gerente.id : null;
      },
    }).executar({
      itemId,
      operadorId: operador.id,
      operadorNome: operador.nome,
      pinGerente,
    });
  });
}

export async function listarEventosComandasAction() {
  await exigirSessao();
  const eventos = await db.orm.public.LogAuditoria.where(log => log.acao.in(["INCLUSAO_ITEM", "CANCELAMENTO_ITEM", "ENTREGA_ITEM", "ABERTURA_COMANDA"]))
    .orderBy(log => log.id.desc()).limit(50).all();
  const mesas = await db.orm.public.Mesa.all();
  return eventos.map(evento => {
    let numeroMesa: number | null = null;
    try { const dados = JSON.parse(evento.detalhes); numeroMesa = dados.mesa ?? mesas.find(mesa => mesa.id === dados.mesaId)?.numero ?? null; } catch { /* Evento antigo */ }
    return { ...evento, numeroMesa, criadoEm: evento.criadoEm.toISOString() };
  });
}

export async function cancelarComandaVaziaAction(comandaId: number, pinGerente: string) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA", "GARCOM", "BUFE"]);
    validarInteiro(comandaId, "Comanda");
    const autorizacao = await validarPinGerenteAction(pinGerente);
    if (!autorizacao.valido || !autorizacao.gerente) throw new ErroRegra("PIN do gerente inválido ou limite de tentativas atingido.");
    return transacaoOperacional(async transacao => {
      const comanda = await transacao.orm.public.Comanda.where({ id: comandaId, status: "ABERTA" }).first();
      if (!comanda) throw new ErroRegra("Comanda indisponível ou já encerrada.");
      if (await transacao.orm.public.Pagamento.where({ comandaId }).first()) throw new ErroRegra("Esta comanda possui pagamentos registrados. Confira a venda no caixa antes de cancelar.");
      if (await transacao.orm.public.ItemComanda.where({ comandaId, cancelado: false }).first()) throw new ErroRegra("Cancele os itens ativos ou receba o pagamento antes de encerrar.");
      await transacao.orm.public.Comanda.where({ id: comandaId }).update({ status: "CANCELADA", versao: comanda.versao + 1 });
      await registrarEventoComanda(transacao, operador.id, "CANCELAMENTO_COMANDA", { comandaId, codigo: comanda.codigoDiario, gerenteId: autorizacao.gerente!.id, turnoOriginalId: comanda.turnoId, motivo: "Comanda sem consumo" });
      return { sucesso: true as const };
    });
  });
}
