import { ValidadorGerentePort } from "@/application/use-cases/RemoverItemComandaUseCase";

export class ValidadorAutorizacaoGerenteLocal implements ValidadorGerentePort {
  constructor(private readonly pinConfigurado: string) {}

  public validarPin(pin: string): boolean {
    return pin.trim() === this.pinConfigurado;
  }
}
