import { validarInteiro } from "../services/Validacao";

export interface DadosProduto {
  readonly id: number;
  readonly nome: string;
  readonly categoriaId: number;
  readonly precoCentavos: number;
  readonly controlarEstoque?: boolean;
  readonly estoqueAtual?: number;
  readonly estoqueMinimo?: number;
  readonly descricaoEmbalagem?: string | null;
  readonly imagemUrl?: string | null;
}

export class Produto {
  public readonly id: number;
  public readonly nome: string;
  public readonly categoriaId: number;
  public readonly precoCentavos: number;
  public readonly controlarEstoque: boolean;
  public readonly estoqueAtual: number;
  public readonly estoqueMinimo: number;
  public readonly descricaoEmbalagem: string | null;
  public readonly imagemUrl: string | null;

  constructor(dados: DadosProduto) {
    if (!dados.nome || dados.nome.trim().length < 2) {
      throw new Error("O nome do produto deve ter pelo menos 2 caracteres.");
    }
    if (
      !Number.isSafeInteger(dados.precoCentavos) ||
      dados.precoCentavos <= 0 ||
      dados.precoCentavos > 2147483647
    ) {
      throw new Error(
        "O preço do produto deve ser um valor inteiro positivo em centavos.",
      );
    }

    const controlarEstoque = dados.controlarEstoque ?? false;
    if (typeof controlarEstoque !== "boolean") {
      throw new Error("A configuração de controle de estoque deve ser booleana.");
    }
    const estoqueAtual = dados.estoqueAtual ?? 0;
    const estoqueMinimo = dados.estoqueMinimo ?? 0;
    validarInteiro(estoqueAtual, "Estoque atual", 0);
    validarInteiro(estoqueMinimo, "Estoque mínimo", 0);

    this.id = dados.id;
    this.nome = dados.nome.trim();
    this.categoriaId = dados.categoriaId;
    this.precoCentavos = dados.precoCentavos;
    this.controlarEstoque = controlarEstoque;
    this.estoqueAtual = estoqueAtual;
    this.estoqueMinimo = estoqueMinimo;
    this.descricaoEmbalagem = dados.descricaoEmbalagem ?? null;
    this.imagemUrl = dados.imagemUrl ?? null;
  }
}
