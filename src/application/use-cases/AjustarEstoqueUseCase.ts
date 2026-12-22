import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";

export interface DadosAjusteEstoque {
  produtoId: number;
  quantidade: number;
  observacao: string;
}

export interface RepositorioAjusteEstoquePort {
  ajustar(dados: DadosAjusteEstoque): Promise<void>;
}

export class AjustarEstoqueUseCase {
  constructor(private readonly repositorio: RepositorioAjusteEstoquePort) {}

  executar(dados: DadosAjusteEstoque): Promise<void> {
    if (!dados || typeof dados !== "object") throw new ErroRegra("Ajuste de estoque inválido.");
    validarInteiro(dados.produtoId, "Produto");
    if (!Number.isSafeInteger(dados.quantidade) || dados.quantidade === 0
      || Math.abs(dados.quantidade) > 2147483647) {
      throw new ErroRegra("A quantidade do ajuste deve ser um inteiro diferente de zero.");
    }
    const observacao = validarTexto(dados.observacao, "observação", 500);
    return this.repositorio.ajustar({ ...dados, observacao });
  }
}
