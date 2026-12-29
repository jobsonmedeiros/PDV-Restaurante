import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro } from "@/domain/services/Validacao";

export type ResultadoCancelamentoItemComanda =
  | { sucesso: true }
  | { sucesso: false; exigePinGerente: true; erro: string };

export interface RepositorioCancelamentoItemComanda {
  obterAutorItem(itemId: number): Promise<number | null>;
  cancelar(dados: { itemId: number; operadorId: number; operadorNome: string; gerenteId: number | null }): Promise<ResultadoCancelamentoItemComanda>;
}

export interface ValidadorPinGerenteComanda {
  validar(pin: string): Promise<number | null>;
}

export class CancelarItemComandaUseCase {
  constructor(
    private readonly repositorio: RepositorioCancelamentoItemComanda,
    private readonly validadorGerente: ValidadorPinGerenteComanda,
  ) {}

  async executar(dados: { itemId: number; operadorId: number; operadorNome: string; pinGerente?: string }): Promise<ResultadoCancelamentoItemComanda> {
    validarInteiro(dados.itemId, "Item");
    validarInteiro(dados.operadorId, "Operador");
    const operadorNome = dados.operadorNome.trim();
    if (!operadorNome) throw new ErroRegra("Identifique o operador antes de cancelar o item.");
    const autorId = await this.repositorio.obterAutorItem(dados.itemId);
    if (autorId === null) throw new ErroRegra("Item inexistente.");

    let gerenteId: number | null = null;
    if (autorId !== dados.operadorId || dados.pinGerente !== undefined) {
      if (!dados.pinGerente) {
        return {
          sucesso: false as const,
          exigePinGerente: true,
          erro: "Informe o PIN do gerente para remover o item de outro colaborador.",
        };
      }
      gerenteId = await this.validadorGerente.validar(dados.pinGerente);
      if (gerenteId === null) {
        return {
          sucesso: false as const,
          exigePinGerente: true,
          erro: "PIN inválido ou limite de tentativas atingido.",
        };
      }
    }

    return this.repositorio.cancelar({
      itemId: dados.itemId,
      operadorId: dados.operadorId,
      operadorNome,
      gerenteId,
    });
  }
}
