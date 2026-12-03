import { Comanda } from "@/domain/entities/Comanda";

export interface ValidadorGerentePort {
  validarPin(pin: string): Promise<boolean> | boolean;
}

export interface ResultadoRemocao {
  sucesso: boolean;
  exigeAutorizacao?: boolean;
  mensagem?: string;
}

export class RemoverItemComandaUseCase {
  constructor(private readonly validadorGerente: ValidadorGerentePort) {}

  public async executar(params: {
    comanda: Comanda;
    itemId: string;
    usuarioSolicitanteId: number;
    pinGerenteFornecido?: string;
  }): Promise<ResultadoRemocao> {
    const { comanda, itemId, usuarioSolicitanteId, pinGerenteFornecido } = params;

    const precisaDePin = comanda.verificarExigeAutorizacaoParaRemover(
      itemId,
      usuarioSolicitanteId
    );

    if (precisaDePin) {
      if (!pinGerenteFornecido) {
        return {
          sucesso: false,
          exigeAutorizacao: true,
          mensagem: "Este item foi lançado por outro colaborador. Informe o PIN do gerente.",
        };
      }

      const pinValido = await this.validadorGerente.validarPin(pinGerenteFornecido);
      if (!pinValido) {
        return {
          sucesso: false,
          exigeAutorizacao: true,
          mensagem: "PIN do gerente inválido. Remoção não autorizada.",
        };
      }
    }

    comanda.removerItem(itemId);
    return { sucesso: true };
  }
}
