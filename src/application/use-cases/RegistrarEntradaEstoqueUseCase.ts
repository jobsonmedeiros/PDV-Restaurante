import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";

export interface ItemEntradaEstoque {
  produtoId: number;
  quantidade: number;
}

export interface DadosEntradaEstoque {
  itens: ItemEntradaEstoque[];
  observacao?: string;
}

export interface RepositorioEntradaEstoquePort {
  registrarEntrada(dados: DadosEntradaEstoque): Promise<void>;
}

export class RegistrarEntradaEstoqueUseCase {
  constructor(private readonly repositorio: RepositorioEntradaEstoquePort) {}

  executar(dados: DadosEntradaEstoque): Promise<void> {
    if (!dados || typeof dados !== "object" || !Array.isArray(dados.itens) || dados.itens.length === 0) {
      throw new ErroRegra("Informe ao menos um produto para registrar a entrada.");
    }

    for (const item of dados.itens) {
      if (!item || typeof item !== "object") throw new ErroRegra("Item de entrada inválido.");
      validarInteiro(item.produtoId, "Produto");
      validarInteiro(item.quantidade, "Quantidade");
    }

    const observacao = dados.observacao === undefined
      ? undefined
      : validarTexto(dados.observacao, "observação", 500);
    return this.repositorio.registrarEntrada({ itens: dados.itens, observacao });
  }
}
