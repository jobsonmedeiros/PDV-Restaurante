import { ValidadorGerentePort } from "@/application/use-cases/RemoverItemComandaUseCase";
import { validarPinGerenteAction } from "@/actions/autenticacao";

export class ValidadorAutorizacaoGerentePrisma implements ValidadorGerentePort {
  public async validarPin(pin: string): Promise<boolean> {
    const resultado = await validarPinGerenteAction(pin);
    return resultado.valido;
  }
}
