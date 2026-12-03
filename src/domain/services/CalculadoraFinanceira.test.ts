import { CalculadoraFinanceira, MovimentacaoNota } from "./CalculadoraFinanceira";

const contaComDesconto = 2500;
const notas: MovimentacaoNota[] = [
  { id: "1", tipo: "RECEBI", valorCentavos: 1000 },
  { id: "2", tipo: "RECEBI", valorCentavos: 1000 },
  { id: "3", tipo: "RECEBI", valorCentavos: 1000 },
  { id: "4", tipo: "DEVOLVI", valorCentavos: 300 },
];

const desembolsado = CalculadoraFinanceira.calcularLiquidoDinheiroCentavos(notas);
const trocoRetido = CalculadoraFinanceira.calcularTrocoCentavos(contaComDesconto, [], notas);
const contaProvada = desembolsado - trocoRetido;

console.log({
  desembolsadoPelosAmigos: CalculadoraFinanceira.formatarMoedaBRL(desembolsado),
  trocoAindaNoCaixa: CalculadoraFinanceira.formatarMoedaBRL(trocoRetido),
  valorRealDaConta: CalculadoraFinanceira.formatarMoedaBRL(contaProvada),
  integro: contaProvada === contaComDesconto,
});
