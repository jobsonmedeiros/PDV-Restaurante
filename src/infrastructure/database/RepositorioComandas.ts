import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro } from "@/domain/services/Validacao";
import type { DadosAberturaComanda } from "@/application/use-cases/AbrirComandaUseCase";
import type { DadosLancamentoItemComanda } from "@/application/use-cases/LancarItemComandaUseCase";
import type {
  RepositorioCancelamentoItemComanda,
  ResultadoCancelamentoItemComanda,
} from "@/application/use-cases/CancelarItemComandaUseCase";
import { db } from "@/prisma/db";
import { gerarCodigoDiario, obterTurnoAberto, registrarEventoComanda, validarMesa } from "./comandas";
import { transacaoOperacional } from "./transacao";

export class RepositorioComandas implements RepositorioCancelamentoItemComanda {
  async obterAutorItem(itemId: number): Promise<number | null> {
    const item = await db.orm.public.ItemComanda.where({ id: itemId }).first();
    return item?.autorId ?? null;
  }

  async cancelar(dados: { itemId: number; operadorId: number; operadorNome: string; gerenteId: number | null }): Promise<ResultadoCancelamentoItemComanda> {
    return transacaoOperacional(async (transacao) => {
      const turno = await transacao.orm.public.TurnoCaixa.where({ status: "ABERTO" }).first();
      const item = await transacao.orm.public.ItemComanda.where({ id: dados.itemId, cancelado: false }).first();
      if (!item) throw new ErroRegra("Item já cancelado.");
      const comanda = await transacao.orm.public.Comanda.where({ id: item.comandaId, status: "ABERTA" }).first();
      if (!comanda) throw new ErroRegra("Comanda encerrada. Se a venda foi paga, use a devolução com PIN do gerente.");
      if (await transacao.orm.public.Pagamento.where({ comandaId: comanda.id }).first()) {
        throw new ErroRegra("Esta comanda possui pagamentos registrados. Confira a venda no caixa antes de cancelar.");
      }
      if ((item.autorId !== dados.operadorId || comanda.turnoId !== turno?.id) && dados.gerenteId === null) {
        return {
          sucesso: false as const,
          exigePinGerente: true,
          erro: "Informe o PIN do gerente para cancelar uma pendência de outro colaborador ou de um turno anterior.",
        };
      }
      await transacao.orm.public.ItemComanda.where({ id: item.id }).update({
        cancelado: true,
        canceladoPorId: dados.operadorId,
      });
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({
        valorTotalCentavos: comanda.valorTotalCentavos - item.subtotalCentavos,
        versao: comanda.versao + 1,
      });
      await registrarEventoComanda(transacao, dados.operadorId, "CANCELAMENTO_ITEM", {
        comandaId: comanda.id,
        codigo: comanda.codigoDiario,
        mesaId: comanda.mesaId,
        responsavel: comanda.nomeResponsavel,
        itemId: item.id,
        produto: item.nomeHistorico,
        quantidade: item.quantidade,
        autor: dados.operadorNome,
        gerenteId: dados.gerenteId,
        turnoOriginalId: comanda.turnoId,
        foraTurnoAtual: comanda.turnoId !== turno?.id,
      });
      return { sucesso: true as const };
    });
  }

  async abrir(dados: DadosAberturaComanda): Promise<{ comandaId: number; codigoDiario: string }> {
    return transacaoOperacional(async (transacao) => {
      const configuracao = await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
      if (configuracao?.modoOperacao !== "PEDIDOS_SALAO") {
        throw new ErroRegra("O restaurante está no modo Comanda de Papel. Registre a venda no PDV.");
      }
      const turno = await obterTurnoAberto(transacao);
      const mesaId = await validarMesa(transacao, dados.numeroMesa);
      const comanda = await transacao.orm.public.Comanda.create({
        codigoDiario: await gerarCodigoDiario(transacao, "S"),
        mesaId,
        turnoId: turno.id,
        criadoPorId: dados.operadorId,
        nomeResponsavel: dados.nomeResponsavel,
        status: "ABERTA",
        valorTotalCentavos: 0,
      });
      await registrarEventoComanda(transacao, dados.operadorId, "ABERTURA_COMANDA", {
        comandaId: comanda.id,
        codigo: comanda.codigoDiario,
        mesa: dados.numeroMesa,
        responsavel: dados.nomeResponsavel,
      });
      return { comandaId: comanda.id, codigoDiario: comanda.codigoDiario };
    });
  }

  async lancar(dados: Omit<DadosLancamentoItemComanda, "observacao"> & { observacao: string | null }): Promise<void> {
    return transacaoOperacional(async (transacao) => {
      const turno = await obterTurnoAberto(transacao);
      const comanda = await transacao.orm.public.Comanda
        .where({ id: dados.comandaId, status: "ABERTA", turnoId: turno.id }).first();
      if (!comanda) throw new ErroRegra("Comanda encerrada ou indisponível.");
      const produto = await transacao.orm.public.Produto
        .where({ id: dados.produtoId, ativo: true, disponivel: true }).first();
      if (!produto) throw new ErroRegra("Produto indisponível.");
      const categoria = await transacao.orm.public.CategoriaProduto
        .where({ id: produto.categoriaId, ativa: true }).first();
      if (!categoria) throw new ErroRegra("Categoria indisponível.");
      const subtotal = produto.precoCentavos * dados.quantidade;
      validarInteiro(subtotal, "Subtotal");
      validarInteiro(comanda.valorTotalCentavos + subtotal, "Total");
      const item = await transacao.orm.public.ItemComanda.create({
        comandaId: comanda.id,
        produtoId: produto.id,
        nomeHistorico: produto.nome,
        quantidade: dados.quantidade,
        precoUnitarioCentavos: produto.precoCentavos,
        subtotalCentavos: subtotal,
        observacao: dados.observacao,
        autorId: dados.operadorId,
        autorNome: dados.operadorNome,
      });
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({
        valorTotalCentavos: comanda.valorTotalCentavos + subtotal,
        versao: comanda.versao + 1,
      });
      await registrarEventoComanda(transacao, dados.operadorId, "INCLUSAO_ITEM", {
        comandaId: comanda.id,
        codigo: comanda.codigoDiario,
        mesaId: comanda.mesaId,
        responsavel: comanda.nomeResponsavel,
        itemId: item.id,
        produto: produto.nome,
        quantidade: item.quantidade,
        autor: dados.operadorNome,
      });
    });
  }
}
