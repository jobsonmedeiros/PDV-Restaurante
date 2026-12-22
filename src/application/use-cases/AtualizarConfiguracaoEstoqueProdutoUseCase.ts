import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro } from "@/domain/services/Validacao";

export interface DadosConfiguracaoEstoqueProduto {
  produtoId: number;
  controlarEstoque: boolean;
  estoqueMinimo: number;
  descricaoEmbalagem: string | null;
  imagemUrl: string | null;
}

export interface RepositorioConfiguracaoEstoqueProdutoPort {
  atualizarConfiguracao(dados: DadosConfiguracaoEstoqueProduto): Promise<void>;
}

export class AtualizarConfiguracaoEstoqueProdutoUseCase {
  constructor(private readonly repositorio: RepositorioConfiguracaoEstoqueProdutoPort) {}

  executar(dados: DadosConfiguracaoEstoqueProduto): Promise<void> {
    if (!dados || typeof dados !== "object") throw new ErroRegra("Configuração de estoque inválida.");
    validarInteiro(dados.produtoId, "Produto");
    if (typeof dados.controlarEstoque !== "boolean") {
      throw new ErroRegra("A configuração de controle de estoque deve ser booleana.");
    }
    validarInteiro(dados.estoqueMinimo, "Estoque mínimo", 0);
    if (dados.descricaoEmbalagem !== null && typeof dados.descricaoEmbalagem !== "string") {
      throw new ErroRegra("Descrição da embalagem inválida.");
    }
    if (dados.imagemUrl !== null && typeof dados.imagemUrl !== "string") {
      throw new ErroRegra("Endereço da imagem inválido.");
    }
    return this.repositorio.atualizarConfiguracao(dados);
  }
}
