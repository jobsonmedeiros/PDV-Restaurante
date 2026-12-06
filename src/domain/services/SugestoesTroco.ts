export interface ParcelaTroco {
  valorCentavos: number;
  quantidade: number;
  tipo: "NOTA" | "MOEDA";
}
export interface SugestaoTroca {
  valorExtraCentavos: number;
  trocoCentavos: number;
}

/** Sugestões nominais: não pressupõem estoque físico na gaveta. */
export class SugestoesTroco {
  static calcular(trocoCentavos: number): {
    composicao: ParcelaTroco[];
    centavosSemMoedaComum: number;
    troca: SugestaoTroca | null;
  } {
    const composicao: ParcelaTroco[] = [];
    if (!Number.isSafeInteger(trocoCentavos) || trocoCentavos <= 0 || trocoCentavos > 2147483647) {
      return { composicao, centavosSemMoedaComum: 0, troca: null };
    }
    let restante = trocoCentavos;
    for (const valorCentavos of [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 25, 10, 5]) {
      const quantidade = Math.floor(restante / valorCentavos);
      if (quantidade > 0) {
        composicao.push({ valorCentavos, quantidade, tipo: valorCentavos >= 200 ? "NOTA" : "MOEDA" });
        restante %= valorCentavos;
      }
    }
    // Preferir troco em múltiplos de R$ 10; limitar o adicional a R$ 5.
    const ateDez = (1000 - trocoCentavos % 1000) % 1000;
    const valorExtraCentavos = ateDez <= 500 ? ateDez : (500 - trocoCentavos % 500) % 500;
    const troca = valorExtraCentavos > 0 && valorExtraCentavos % 5 === 0
      && trocoCentavos + valorExtraCentavos <= 2147483647
      ? { valorExtraCentavos, trocoCentavos: trocoCentavos + valorExtraCentavos } : null;
    return { composicao, centavosSemMoedaComum: restante, troca };
  }
}
