import type { DadosVenda, RepositorioVendasPort, ResultadoVenda } from "@/application/use-cases/RegistrarVendaUseCase";
import { conferirPagamento } from "@/domain/services/ConferenciaPagamento";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { exigirSessao, resumir, type SessaoOperador } from "@/infrastructure/security/sessao";
import { gerarCodigoDiario, obterTurnoAberto, registrarEventoComanda, validarMesa } from "./comandas";
import { registrarMovimentacaoEstoque } from "./movimentacoesEstoque";
import { transacaoOperacional } from "./transacao";

export class RepositorioVendas implements RepositorioVendasPort {
  constructor(private readonly identificar: () => Promise<SessaoOperador> = () => exigirSessao(["CAIXA", "GERENTE"]),
    private readonly transacionar: typeof transacaoOperacional = transacaoOperacional) {}
  async registrar(dados: DadosVenda): Promise<ResultadoVenda> {
    const operador = await this.identificar();
    const resumoOperacao = resumir(JSON.stringify({ operadorId: operador.id, dados }));
    return this.transacionar(async (transacao) => {
      const anterior = await transacao.orm.public.Comanda.where({ chaveOperacao: dados.chaveOperacao }).first();
      if (anterior) {
        if (anterior.resumoOperacao !== resumoOperacao) throw new ErroRegra("Esta operação já foi utilizada com outros valores.");
        return { sucesso: true, comandaId: anterior.id, codigoDiario: anterior.codigoDiario, trocoCentavos: anterior.trocoCentavos };
      }
      const configuracao = await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
      if (dados.modoOperacao !== configuracao!.modoOperacao) throw new ErroRegra("O gerente alterou o modo de operação. Atualize a tela.");
      const turno = await obterTurnoAberto(transacao);
      let comanda = dados.comandaSalaoId ? await transacao.orm.public.Comanda.where({ id: dados.comandaSalaoId }).first() : null;
      const itensPapel = [];
      let itensVendidos: Array<{ produtoId: number; quantidade: number }> = [];
      let total = 0;
      if (configuracao!.modoOperacao === "PEDIDOS_SALAO") {
        if (!comanda || comanda.status !== "ABERTA" || comanda.turnoId !== turno.id) throw new ErroRegra("Comanda indisponível ou já encerrada.");
        if (!comanda.nomeResponsavel.trim()) throw new ErroRegra("Identifique o responsável antes de fechar.");
        validarInteiro(dados.versaoComanda, "Versão da comanda", 0);
        if (dados.versaoComanda !== comanda.versao) throw new ErroRegra("A comanda mudou. Confira os itens atualizados antes de pagar.");
        const itens = await transacao.orm.public.ItemComanda.where({ comandaId: comanda.id, cancelado: false }).all();
        if (!itens.length) throw new ErroRegra("A comanda não possui itens.");
        if (itens.some(item => !item.entregue)) throw new ErroRegra("Há itens pendentes. Registre a entrega ou cancele com autorização antes de fechar.");
        itensVendidos = itens.map(item => ({ produtoId: item.produtoId, quantidade: item.quantidade }));
        total = itens.reduce((soma, item) => soma + item.subtotalCentavos, 0);
      } else {
        if (!dados.vendaBalcao) validarTexto(dados.numeroComandaPapel, "Nº da Comanda de Papel", 50);
        if (dados.comandaSalaoId) throw new ErroRegra("Comanda do salão não pertence ao modo papel.");
        itensVendidos = dados.itens;
        for (const item of dados.itens) {
          const produto = await transacao.orm.public.Produto.where({ id: item.produtoId, ativo: true, disponivel: true }).first();
          if (!produto) throw new ErroRegra("Um produto ficou indisponível. Confira o catálogo.");
          const categoria = await transacao.orm.public.CategoriaProduto.where({ id: produto.categoriaId, ativa: true }).first();
          if (!categoria) throw new ErroRegra("Categoria indisponível.");
          if (produto.precoCentavos !== item.precoUnitarioCentavos) throw new ErroRegra("Preço alterado: remova e adicione novamente " + produto.nome + ".");
          const subtotalCentavos = produto.precoCentavos * item.quantidade;
          validarInteiro(subtotalCentavos, "Subtotal");
          total += subtotalCentavos;
          itensPapel.push({ produtoId: produto.id, nomeHistorico: produto.nome, quantidade: item.quantidade,
            precoUnitarioCentavos: produto.precoCentavos, subtotalCentavos, entregue: true,
            quantidadeEntregue: item.quantidade, entregueEm: new Date(), entreguePorId: operador.id,
            autorId: operador.id, autorNome: operador.nome, cancelado: false });
        }
      }
      validarInteiro(total, "Total da conta");
      const totalExibido = dados.itens.reduce((soma, item) => soma + item.quantidade * item.precoUnitarioCentavos, 0);
      if (total !== totalExibido) throw new ErroRegra("O total mudou. Confira a comanda antes de finalizar.");
      const conferencia = conferirPagamento(total, dados.pagamentosEletronicos, dados.movimentacoesNotas);
      if (!comanda) {
        const mesaId = await validarMesa(transacao, dados.numeroMesa);
        comanda = await transacao.orm.public.Comanda.create({ codigoDiario: await gerarCodigoDiario(transacao, dados.vendaBalcao ? "A" : "S"),
          numeroComandaPapel: dados.vendaBalcao ? null : dados.numeroComandaPapel!.trim(), mesaId, turnoId: turno.id, criadoPorId: operador.id,
          nomeResponsavel: dados.vendaBalcao ? "Venda de balcão" : mesaId ? "Mesa " + dados.numeroMesa : "Comanda #" + dados.numeroComandaPapel!.trim(),
          status: "ABERTA", valorTotalCentavos: total });
        for (const item of itensPapel) await transacao.orm.public.ItemComanda.create({ ...item, comandaId: comanda.id });
      }
      for (const pagamento of dados.pagamentosEletronicos) await transacao.orm.public.Pagamento.create({
        comandaId: comanda.id, turnoId: turno.id, forma: pagamento.forma, valorCentavos: pagamento.valorCentavos, confirmadoManualmente: true });
      if (dados.movimentacoesNotas.length) {
        const dinheiro = await transacao.orm.public.Pagamento.create({ comandaId: comanda.id, turnoId: turno.id,
          forma: "DINHEIRO", valorCentavos: conferencia.dinheiroCentavos, confirmadoManualmente: true });
        for (const nota of dados.movimentacoesNotas) await transacao.orm.public.EventoCedula.create({
          pagamentoId: dinheiro.id, tipo: nota.tipo, valorCentavos: nota.valorCentavos });
      }
      for (const item of itensVendidos) {
        await registrarMovimentacaoEstoque(transacao, {
          produtoId: item.produtoId,
          tipo: "SAIDA_VENDA",
          quantidade: item.quantidade,
          variacaoEstoque: -item.quantidade,
          somenteProdutosControlados: true,
        });
      }
      await transacao.orm.public.Comanda.where({ id: comanda.id }).update({ status: "FECHADA", fechadaEm: new Date(),
        valorTotalCentavos: total, chaveOperacao: dados.chaveOperacao, resumoOperacao, trocoCentavos: 0, versao: comanda.versao + 1 });
      await registrarEventoComanda(transacao, operador.id, "FECHAMENTO_VENDA", { comandaId: comanda.id, codigo: comanda.codigoDiario, totalCentavos: total, vendaBalcao: dados.vendaBalcao === true, confirmacao: "MANUAL" });
      return { sucesso: true, comandaId: comanda.id, codigoDiario: comanda.codigoDiario, trocoCentavos: 0 };
    });
  }
}
