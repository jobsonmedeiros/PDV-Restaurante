import { validarInteiro, validarTexto } from "@/domain/services/Validacao";

export interface DadosAberturaComanda {
  numeroMesa: number | null;
  nomeResponsavel: string;
  operadorId: number;
  operadorNome: string;
}

export interface RepositorioAberturaComanda {
  abrir(dados: DadosAberturaComanda): Promise<{ comandaId: number; codigoDiario: string }>;
}

export class AbrirComandaUseCase {
  constructor(private readonly repositorio: RepositorioAberturaComanda) {}

  async executar(dados: DadosAberturaComanda) {
    const nomeResponsavel = validarTexto(dados.nomeResponsavel, "nome do responsável", 100);
    if (dados.numeroMesa !== null) validarInteiro(dados.numeroMesa, "Mesa", 1, 500);
    validarInteiro(dados.operadorId, "Operador");
    const operadorNome = validarTexto(dados.operadorNome, "nome do operador", 100);
    const resultado = await this.repositorio.abrir({ ...dados, nomeResponsavel, operadorNome });
    return { sucesso: true as const, ...resultado };
  }
}
