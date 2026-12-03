export type FormaPagamentoEletronico = "PIX" | "DEBITO" | "CREDITO";

export interface RegistroPagamentoEletronico {
  readonly id: string;
  readonly forma: FormaPagamentoEletronico;
  readonly valorCentavos: number;
}

export interface MovimentacaoNota {
  readonly id: string;
  readonly tipo: "RECEBI" | "DEVOLVI";
  readonly valorCentavos: number;
}

export class CalculadoraFinanceira {
  public static calcularTotalEletronicoCentavos(
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>
  ): number {
    return pagamentosEletronicos.reduce((acc, pag) => acc + pag.valorCentavos, 0);
  }

  public static calcularTotalRecebidoDinheiroCentavos(
    movimentacoes: ReadonlyArray<MovimentacaoNota>
  ): number {
    return movimentacoes
      .filter((m) => m.tipo === "RECEBI")
      .reduce((acc, m) => acc + m.valorCentavos, 0);
  }

  public static calcularTotalDevolvidoDinheiroCentavos(
    movimentacoes: ReadonlyArray<MovimentacaoNota>
  ): number {
    return movimentacoes
      .filter((m) => m.tipo === "DEVOLVI")
      .reduce((acc, m) => acc + m.valorCentavos, 0);
  }

  public static calcularLiquidoDinheiroCentavos(
    movimentacoes: ReadonlyArray<MovimentacaoNota>
  ): number {
    return (
      this.calcularTotalRecebidoDinheiroCentavos(movimentacoes) -
      this.calcularTotalDevolvidoDinheiroCentavos(movimentacoes)
    );
  }

  public static calcularTotalPagoGeralCentavos(
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>
  ): number {
    const eletronico = this.calcularTotalEletronicoCentavos(pagamentosEletronicos);
    const liquidoDinheiro = this.calcularLiquidoDinheiroCentavos(movimentacoesNotas);
    return eletronico + liquidoDinheiro;
  }

  public static calcularSaldoRestanteCentavos(
    totalContaCentavos: number,
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>
  ): number {
    const pagoGeral = this.calcularTotalPagoGeralCentavos(
      pagamentosEletronicos,
      movimentacoesNotas
    );
    return Math.max(0, totalContaCentavos - pagoGeral);
  }

  public static calcularTrocoCentavos(
    totalContaCentavos: number,
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>
  ): number {
    const pagoGeral = this.calcularTotalPagoGeralCentavos(
      pagamentosEletronicos,
      movimentacoesNotas
    );
    return Math.max(0, pagoGeral - totalContaCentavos);
  }

  public static formatarMoedaBRL(centavos: number): string {
    return (centavos / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  public static converterTextoParaCentavos(valorTexto: string): number {
    const normalizado = valorTexto.replace(/[^\d.,]/g, "").replace(",", ".");
    const valorNumerico = parseFloat(normalizado);
    if (isNaN(valorNumerico) || valorNumerico < 0) return 0;
    return Math.round(valorNumerico * 100);
  }
}
