import { Comanda } from "@/domain/entities/Comanda";
import {
  CalculadoraFinanceira,
  RegistroPagamentoEletronico,
  MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";

export interface ResultadoFechamento {
  sucesso: boolean;
  erro?: string;
  trocoCentavos?: number;
}

export class FinalizarComandaUseCase {
  public executar(params: {
    comanda: Comanda;
    numeroComandaInformado: string;
    exigeNumeroComanda: boolean;
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>;
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>;
    totalMesasConfiguradas: number;
  }): ResultadoFechamento {
    const {
      comanda,
      numeroComandaInformado,
      exigeNumeroComanda,
      pagamentosEletronicos,
      movimentacoesNotas,
      totalMesasConfiguradas,
    } = params;

    if (exigeNumeroComanda && !numeroComandaInformado.trim()) {
      return {
        sucesso: false,
        erro: "Informe o Nº da Comanda de Papel antes de finalizar a conta.",
      };
    }

    if (comanda.listarItens().length === 0) {
      return { sucesso: false, erro: "A comanda não possui itens lançados." };
    }

    if (
      comanda.numeroMesa !== null &&
      (comanda.numeroMesa < 1 || comanda.numeroMesa > totalMesasConfiguradas)
    ) {
      return {
        sucesso: false,
        erro: `Mesa ${comanda.numeroMesa} inválida. O salão possui mesas de 1 a ${totalMesasConfiguradas}.`,
      };
    }

    const liquidoDinheiro = CalculadoraFinanceira.calcularLiquidoDinheiroCentavos(movimentacoesNotas);
    if (liquidoDinheiro < 0) {
      return {
        sucesso: false,
        erro: `Erro no dinheiro: você devolveu ${CalculadoraFinanceira.formatarMoedaBRL(Math.abs(liquidoDinheiro))} a mais do que recebeu.`,
      };
    }

    const totalConta = comanda.calcularTotalCentavos();
    const saldoRestante = CalculadoraFinanceira.calcularSaldoRestanteCentavos(
      totalConta,
      pagamentosEletronicos,
      movimentacoesNotas
    );

    if (saldoRestante > 0) {
      return {
        sucesso: false,
        erro: `Falta pagar ${CalculadoraFinanceira.formatarMoedaBRL(saldoRestante)} para encerrar a conta.`,
      };
    }

    const troco = CalculadoraFinanceira.calcularTrocoCentavos(
      totalConta,
      pagamentosEletronicos,
      movimentacoesNotas
    );

    return {
      sucesso: true,
      trocoCentavos: troco,
    };
  }
}
