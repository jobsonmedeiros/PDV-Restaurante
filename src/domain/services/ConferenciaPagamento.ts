import { CalculadoraFinanceira, type MovimentacaoNota, type RegistroPagamentoEletronico } from "./CalculadoraFinanceira";
import { validarInteiro } from "./Validacao";
import { ErroRegra } from "./ErroRegra";

export function conferirPagamento(total: number, pagamentos: readonly RegistroPagamentoEletronico[], notas: readonly MovimentacaoNota[]) {
  validarInteiro(total, "Total da conta");
  if (!Array.isArray(pagamentos) || !Array.isArray(notas) || pagamentos.length > 100 || notas.length > 200) throw new ErroRegra("Pagamentos inválidos.");
  for (const pagamento of pagamentos) {
    if (!pagamento || !["PIX", "DEBITO", "CREDITO"].includes(pagamento.forma)) throw new ErroRegra("Forma de pagamento inválida.");
    validarInteiro(pagamento.valorCentavos, "Pagamento");
  }
  conferirHistoricoDinheiro(notas);
  const eletronico = CalculadoraFinanceira.calcularTotalEletronicoCentavos(pagamentos);
  const dinheiro = CalculadoraFinanceira.calcularLiquidoDinheiroCentavos(notas);
  validarInteiro(eletronico, "Total eletrônico", 0);
  if (dinheiro < 0) throw new ErroRegra("O valor devolvido não pode superar o recebido.");
  validarInteiro(dinheiro, "Dinheiro líquido", 0);
  if (eletronico > total) throw new ErroRegra("O pagamento eletrônico supera a conta. Corrija o valor confirmado.");
  const restante = CalculadoraFinanceira.calcularSaldoRestanteCentavos(total, pagamentos, notas);
  if (restante > 0) throw new ErroRegra("Pagamento incompleto. Falta " + CalculadoraFinanceira.formatarMoedaBRL(restante) + ".");
  const troco = CalculadoraFinanceira.calcularTrocoCentavos(total, pagamentos, notas);
  if (troco > 0) throw new ErroRegra("Registre em Devolvi o troco de " + CalculadoraFinanceira.formatarMoedaBRL(troco) + " antes de finalizar.");
  return { dinheiroCentavos: total - eletronico, trocoCentavos: 0 };
}

/** Cada saída precisa estar coberta pelo dinheiro já recebido naquele momento. */
export function conferirHistoricoDinheiro(notas: readonly MovimentacaoNota[]) {
  if (!Array.isArray(notas) || notas.length > 200) throw new ErroRegra("Histórico de dinheiro inválido.");
  let saldo = 0;
  for (const nota of notas) {
    if (!nota || !["RECEBI", "DEVOLVI"].includes(nota.tipo)) throw new ErroRegra("Movimentação de dinheiro inválida.");
    validarInteiro(nota.valorCentavos, "Movimentação");
    saldo += nota.tipo === "RECEBI" ? nota.valorCentavos : -nota.valorCentavos;
    if (saldo < 0) throw new ErroRegra("O valor devolvido não pode superar o dinheiro recebido até aquele momento.");
    validarInteiro(saldo, "Saldo de dinheiro", 0);
  }
}
