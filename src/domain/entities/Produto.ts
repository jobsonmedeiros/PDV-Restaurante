export interface DadosProduto {
  readonly id: number;
  readonly nome: string;
  readonly categoriaId: number;
  readonly precoCentavos: number;
}

export class Produto {
  public readonly id: number;
  public readonly nome: string;
  public readonly categoriaId: number;
  public readonly precoCentavos: number;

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

    this.id = dados.id;
    this.nome = dados.nome.trim();
    this.categoriaId = dados.categoriaId;
    this.precoCentavos = dados.precoCentavos;
  }
}
