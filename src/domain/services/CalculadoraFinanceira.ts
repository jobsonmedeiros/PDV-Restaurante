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
  public static detalharHistoricoNotas(
    movimentacoes: ReadonlyArray<MovimentacaoNota>,
  ) {
    let saldoCentavos = 0;
    return movimentacoes.map((movimentacao) => {
      saldoCentavos +=
        movimentacao.tipo === "RECEBI"
          ? movimentacao.valorCentavos
          : -movimentacao.valorCentavos;
      return { ...movimentacao, saldoCentavos };
    });
  }

  public static calcularTotalEletronicoCentavos(
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
  ): number {
    return pagamentosEletronicos.reduce(
      (acc, pag) => acc + pag.valorCentavos,
      0,
    );
  }

  public static calcularTotalRecebidoDinheiroCentavos(
    movimentacoes: ReadonlyArray<MovimentacaoNota>,
  ): number {
    return movimentacoes
      .filter((m) => m.tipo === "RECEBI")
      .reduce((acc, m) => acc + m.valorCentavos, 0);
  }

  public static calcularTotalDevolvidoDinheiroCentavos(
    movimentacoes: ReadonlyArray<MovimentacaoNota>,
  ): number {
    return movimentacoes
      .filter((m) => m.tipo === "DEVOLVI")
      .reduce((acc, m) => acc + m.valorCentavos, 0);
  }

  public static calcularLiquidoDinheiroCentavos(
    movimentacoes: ReadonlyArray<MovimentacaoNota>,
  ): number {
    return (
      this.calcularTotalRecebidoDinheiroCentavos(movimentacoes) -
      this.calcularTotalDevolvidoDinheiroCentavos(movimentacoes)
    );
  }

  public static calcularTotalPagoGeralCentavos(
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>,
  ): number {
    const eletronico = this.calcularTotalEletronicoCentavos(
      pagamentosEletronicos,
    );
    const liquidoDinheiro =
      this.calcularLiquidoDinheiroCentavos(movimentacoesNotas);
    return eletronico + liquidoDinheiro;
  }

  public static calcularSaldoRestanteCentavos(
    totalContaCentavos: number,
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>,
  ): number {
    const pagoGeral = this.calcularTotalPagoGeralCentavos(
      pagamentosEletronicos,
      movimentacoesNotas,
    );
    return Math.max(0, totalContaCentavos - pagoGeral);
  }

  public static calcularTrocoCentavos(
    totalContaCentavos: number,
    pagamentosEletronicos: ReadonlyArray<RegistroPagamentoEletronico>,
    movimentacoesNotas: ReadonlyArray<MovimentacaoNota>,
  ): number {
    const pagoGeral = this.calcularTotalPagoGeralCentavos(
      pagamentosEletronicos,
      movimentacoesNotas,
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
    const texto = valorTexto.trim().replace(/^R\$\s*/, "");
    if (
      !/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(texto) &&
      !/^\d+(?:\.\d{1,2})?$/.test(texto)
    )
      return 0;
    const normalizado = texto.includes(",")
      ? texto.replaceAll(".", "").replace(",", ".")
      : /^\d{1,3}(?:\.\d{3})+$/.test(texto)
        ? texto.replaceAll(".", "")
        : texto;
    const valorNumerico = Number(normalizado);
    const centavos = Math.round(valorNumerico * 100);
    return Number.isSafeInteger(centavos) && centavos <= 2147483647
      ? centavos
      : 0;
  }
}
