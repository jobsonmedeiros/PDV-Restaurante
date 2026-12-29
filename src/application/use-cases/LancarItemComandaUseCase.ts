import { validarInteiro, validarTexto } from "@/domain/services/Validacao";

export interface DadosLancamentoItemComanda {
  comandaId: number;
  produtoId: number;
  quantidade: number;
  observacao?: string;
  operadorId: number;
  operadorNome: string;
}

export interface RepositorioLancamentoItemComanda {
  lancar(dados: Omit<DadosLancamentoItemComanda, "observacao"> & { observacao: string | null }): Promise<void>;
}

export class LancarItemComandaUseCase {
  constructor(private readonly repositorio: RepositorioLancamentoItemComanda) {}

  async executar(dados: DadosLancamentoItemComanda) {
    validarInteiro(dados.comandaId, "Comanda");
    validarInteiro(dados.produtoId, "Produto");
    validarInteiro(dados.quantidade, "Quantidade", 1, 10000);
    validarInteiro(dados.operadorId, "Operador");
    const operadorNome = validarTexto(dados.operadorNome, "nome do operador", 100);
    const observacao = dados.observacao === undefined || dados.observacao === ""
      ? null
      : validarTexto(dados.observacao, "observação", 500);
    await this.repositorio.lancar({ ...dados, operadorNome, observacao });
    return { sucesso: true as const };
  }
}
