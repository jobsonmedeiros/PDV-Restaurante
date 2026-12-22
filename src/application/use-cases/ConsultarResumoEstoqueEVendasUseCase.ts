import { ErroRegra } from "@/domain/services/ErroRegra";

export interface PeriodoResumoEstoqueEVendas {
  inicio: Date;
  fim: Date;
}

export interface ProdutoResumoEstoque {
  id: number;
  nome: string;
  estoqueAtual: number;
  estoqueMinimo: number;
  descricaoEmbalagem: string | null;
  imagemUrl: string | null;
  estoqueBaixo: boolean;
}

export interface ItemResumoVendas {
  produtoId: number;
  produtoNome: string;
  quantidade: number;
}

export interface ProdutoConfiguravelEstoque {
  id: number;
  nome: string;
  categoriaId: number;
  categoriaNome: string;
  controlarEstoque: boolean;
  estoqueAtual: number;
  estoqueMinimo: number;
  descricaoEmbalagem: string | null;
  imagemUrl: string | null;
}

export interface ResumoEstoqueEVendas {
  inicio: Date;
  fim: Date;
  produtos: ProdutoResumoEstoque[];
  produtosConfiguraveis: ProdutoConfiguravelEstoque[];
  vendas: {
    quantidadeVendas: number;
    totalVendidoCentavos: number;
    quantidadeItens: number;
    itensPorProduto: ItemResumoVendas[];
  };
}

export interface RepositorioResumoEstoqueEVendasPort {
  consultarResumo(periodo: PeriodoResumoEstoqueEVendas): Promise<ResumoEstoqueEVendas>;
}

export class ConsultarResumoEstoqueEVendasUseCase {
  constructor(private readonly repositorio: RepositorioResumoEstoqueEVendasPort) {}

  executar(periodo: PeriodoResumoEstoqueEVendas): Promise<ResumoEstoqueEVendas> {
    if (!periodo || !(periodo.inicio instanceof Date) || Number.isNaN(periodo.inicio.getTime())
      || !(periodo.fim instanceof Date) || Number.isNaN(periodo.fim.getTime())) {
      throw new ErroRegra("Informe um período válido para consultar o estoque e as vendas.");
    }
    if (periodo.fim < periodo.inicio) throw new ErroRegra("O fim do período deve ser posterior ao início.");
    return this.repositorio.consultarResumo(periodo);
  }
}
