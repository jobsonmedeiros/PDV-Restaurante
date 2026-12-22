import type {
  DadosAjusteEstoque,
  RepositorioAjusteEstoquePort,
} from "@/application/use-cases/AjustarEstoqueUseCase";
import type {
  DadosConfiguracaoEstoqueProduto,
  RepositorioConfiguracaoEstoqueProdutoPort,
} from "@/application/use-cases/AtualizarConfiguracaoEstoqueProdutoUseCase";
import type {
  PeriodoResumoEstoqueEVendas,
  RepositorioResumoEstoqueEVendasPort,
  ResumoEstoqueEVendas,
} from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import type {
  DadosEntradaEstoque,
  RepositorioEntradaEstoquePort,
} from "@/application/use-cases/RegistrarEntradaEstoqueUseCase";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { exigirSessao, type SessaoOperador } from "@/infrastructure/security/sessao";
import { db } from "@/prisma/db";
import { registrarMovimentacaoEstoque } from "./movimentacoesEstoque";
import { transacaoOperacional } from "./transacao";

export class RepositorioEstoque implements
  RepositorioEntradaEstoquePort,
  RepositorioAjusteEstoquePort,
  RepositorioConfiguracaoEstoqueProdutoPort,
  RepositorioResumoEstoqueEVendasPort {
  constructor(
    private readonly identificar: () => Promise<SessaoOperador> = () => exigirSessao(["CAIXA", "GERENTE"]),
    private readonly transacionar: typeof transacaoOperacional = transacaoOperacional,
    private readonly banco: typeof db = db,
  ) {}

  async registrarEntrada(dados: DadosEntradaEstoque): Promise<void> {
    await this.identificar();
    await this.transacionar(async (transacao) => {
      for (const item of dados.itens) {
        await registrarMovimentacaoEstoque(transacao, {
          produtoId: item.produtoId,
          tipo: "ENTRADA",
          quantidade: item.quantidade,
          variacaoEstoque: item.quantidade,
          observacao: dados.observacao,
        });
      }
    });
  }

  async ajustar(dados: DadosAjusteEstoque): Promise<void> {
    await this.identificar();
    await this.transacionar(async (transacao) => {
      await registrarMovimentacaoEstoque(transacao, {
        produtoId: dados.produtoId,
        tipo: "AJUSTE",
        quantidade: Math.abs(dados.quantidade),
        variacaoEstoque: dados.quantidade,
        observacao: dados.observacao,
      });
    });
  }

  async atualizarConfiguracao(dados: DadosConfiguracaoEstoqueProduto): Promise<void> {
    await this.identificar();
    await this.transacionar(async (transacao) => {
      const produto = await transacao.orm.public.Produto.where({ id: dados.produtoId }).first();
      if (!produto) throw new ErroRegra("Produto não encontrado.");
      await transacao.orm.public.Produto.where({ id: dados.produtoId }).update({
        controlarEstoque: dados.controlarEstoque,
        estoqueMinimo: dados.estoqueMinimo,
        descricaoEmbalagem: dados.descricaoEmbalagem,
        imagemUrl: dados.imagemUrl,
      });
    });
  }

  async consultarResumo(periodo: PeriodoResumoEstoqueEVendas): Promise<ResumoEstoqueEVendas> {
    await this.identificar();
    const [produtosCadastrados, comandas] = await Promise.all([
      this.banco.orm.public.Produto
        .include("categoria", (categoria) => categoria.select("id", "nome"))
        .all(),
      this.banco.orm.public.Comanda
        .where((comanda) => comanda.status.eq("FECHADA"))
        .where((comanda) => comanda.fechadaEm.gte(periodo.inicio))
        .where((comanda) => comanda.fechadaEm.lte(periodo.fim))
        .include("itens", (itens) =>
          itens.where({ cancelado: false }).select("produtoId", "quantidade"),
        )
        .all(),
    ]);

    const nomesProdutos = new Map<number, string>();
    for (const produto of produtosCadastrados) nomesProdutos.set(produto.id, produto.nome);
    const quantidadesPorProduto = new Map<number, number>();
    let quantidadeItens = 0;
    let totalVendidoCentavos = 0;

    for (const comanda of comandas) {
      totalVendidoCentavos += comanda.valorTotalCentavos;
      for (const item of comanda.itens) {
        quantidadeItens += item.quantidade;
        quantidadesPorProduto.set(
          item.produtoId,
          (quantidadesPorProduto.get(item.produtoId) ?? 0) + item.quantidade,
        );
      }
    }

    if (!Number.isSafeInteger(totalVendidoCentavos) || !Number.isSafeInteger(quantidadeItens)) {
      throw new ErroRegra("O resumo do período ultrapassa o limite numérico permitido.");
    }

    const itensPorProduto = [...quantidadesPorProduto].map(([produtoId, quantidade]) => {
      const produtoNome = nomesProdutos.get(produtoId);
      if (!produtoNome) throw new ErroRegra(`Produto ${produtoId} não encontrado no resumo de vendas.`);
      return { produtoId, produtoNome, quantidade };
    });

    return {
      inicio: periodo.inicio,
      fim: periodo.fim,
      produtos: produtosCadastrados.filter((produto) => produto.controlarEstoque).map((produto) => ({
        id: produto.id,
        nome: produto.nome,
        estoqueAtual: produto.estoqueAtual,
        estoqueMinimo: produto.estoqueMinimo,
        descricaoEmbalagem: produto.descricaoEmbalagem,
        imagemUrl: produto.imagemUrl,
        estoqueBaixo: produto.estoqueAtual <= produto.estoqueMinimo,
      })),
      produtosConfiguraveis: produtosCadastrados.map((produto) => ({
        id: produto.id,
        nome: produto.nome,
        categoriaId: produto.categoriaId,
        categoriaNome: produto.categoria?.nome ?? "Sem categoria",
        controlarEstoque: produto.controlarEstoque,
        estoqueAtual: produto.estoqueAtual,
        estoqueMinimo: produto.estoqueMinimo,
        descricaoEmbalagem: produto.descricaoEmbalagem,
        imagemUrl: produto.imagemUrl,
      })),
      vendas: {
        quantidadeVendas: comandas.length,
        totalVendidoCentavos,
        quantidadeItens,
        itensPorProduto,
      },
    };
  }
}
