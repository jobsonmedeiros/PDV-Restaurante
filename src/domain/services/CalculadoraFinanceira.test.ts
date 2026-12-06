import { test } from "node:test";
import assert from "node:assert/strict";
import { CalculadoraFinanceira as calculadora } from "./CalculadoraFinanceira";
import { conferirPagamento, conferirHistoricoDinheiro } from "./ConferenciaPagamento";
import { pinSeguro } from "./PoliticaPin";
const pagamentos = [{ id: "pix", forma: "PIX" as const, valorCentavos: 2500 }];
const notas = [
  { id: "1", tipo: "RECEBI" as const, valorCentavos: 6000 },
  { id: "2", tipo: "DEVOLVI" as const, valorCentavos: 1500 },
  { id: "3", tipo: "RECEBI" as const, valorCentavos: 1000 },
];
test("TA04: dinheiro misto separa recebido, devolvido, líquido e troco", () => {
  assert.equal(calculadora.calcularTotalRecebidoDinheiroCentavos(notas), 7000);
  assert.equal(calculadora.calcularTotalDevolvidoDinheiroCentavos(notas), 1500);
  assert.equal(calculadora.calcularLiquidoDinheiroCentavos(notas), 5500);
  assert.equal(
    calculadora.calcularTrocoCentavos(7000, pagamentos, notas),
    1000,
  );
  assert.throws(() => conferirPagamento(7000, pagamentos, notas), /Devolvi/);
  assert.deepEqual(
    conferirPagamento(7000, pagamentos, [
      ...notas,
      { id: "4", tipo: "DEVOLVI", valorCentavos: 1000 },
    ]),
    { dinheiroCentavos: 4500, trocoCentavos: 0 },
  );
});
test("bloqueia pagamento insuficiente, negativo, fracionário e forma adulterada", () => {
  assert.throws(() => conferirPagamento(7000, pagamentos, []), /incompleto/);
  for (const valorCentavos of [-1, 0, 1.5, NaN, Infinity, 2147483648]) {
    assert.throws(() =>
      conferirPagamento(7000, [{ ...pagamentos[0], valorCentavos }], []),
    );
  }
  assert.throws(() =>
    conferirPagamento(
      7000,
      [{ ...pagamentos[0], forma: "DINHEIRO" as "PIX" }],
      [],
    ),
  );
  assert.throws(
    () =>
      conferirPagamento(
        7000,
        [],
        [{ id: "1", tipo: "DEVOLVI", valorCentavos: 1 }],
      ),
    /devolvido/,
  );
});
test("pagamento eletrônico excedente não gera troco em espécie", () => {
  assert.throws(() => conferirPagamento(2000, pagamentos, []), /eletrônico/);
  assert.deepEqual(conferirPagamento(2500, pagamentos, []), {
    dinheiroCentavos: 0,
    trocoCentavos: 0,
  });
});
test("conversão monetária pt-BR não aceita valores malformados ou negativos", () => {
  for (const [texto, esperado] of [
    ["1.234", 123400],
    ["1.234.567,89", 123456789],
    ["1.234,56", 123456],
    ["R$ 25,00", 2500],
    ["12.50", 1250],
    ["-12", 0],
    ["1,2,3", 0],
    ["abc10", 0],
    ["", 0],
  ] as const)
    assert.equal(
      calculadora.converterTextoParaCentavos(texto),
      esperado,
      texto,
    );
});
test("PINs escolhidos pelo restaurante permanecem válidos", () => {
  for (const pin of ["1234", "1111", "2222", "3333", "4444", "583927"])
    assert.equal(pinSeguro(pin), true);
  for (const pin of ["123", "123456789", "12abcd", ""])
    assert.equal(pinSeguro(pin), false);
});

test("preserva o teste original: conta de 25, recebido 30 e devolvido 3 deixa troco de 2", () => {
  const notas = [1, 2, 3].map((id) => ({
    id: String(id),
    tipo: "RECEBI" as const,
    valorCentavos: 1000,
  }));
  const movimentos = [
    ...notas,
    { id: "4", tipo: "DEVOLVI" as const, valorCentavos: 300 },
  ];
  assert.equal(calculadora.calcularLiquidoDinheiroCentavos(movimentos), 2700);
  assert.equal(calculadora.calcularTrocoCentavos(2500, [], movimentos), 200);
});
test("dinheiro entregue depois do primeiro troco mantém todas as movimentações", () => {
  const movimentos = [
    { id: "1", tipo: "RECEBI" as const, valorCentavos: 5000 },
    { id: "2", tipo: "DEVOLVI" as const, valorCentavos: 1300 },
    { id: "3", tipo: "RECEBI" as const, valorCentavos: 2000 },
  ];
  assert.deepEqual(
    calculadora
      .detalharHistoricoNotas(movimentos)
      .map((movimento) => movimento.saldoCentavos),
    [5000, 3700, 5700],
  );
  assert.equal(calculadora.calcularTrocoCentavos(3700, [], movimentos), 2000);
  assert.equal(
    calculadora.calcularTrocoCentavos(
      3700,
      [],
      [...movimentos, { id: "4", tipo: "DEVOLVI", valorCentavos: 2000 }],
    ),
    0,
  );
  const editadas = movimentos.map((movimento) =>
    movimento.id === "3" ? { ...movimento, valorCentavos: 1000 } : movimento,
  );
  assert.equal(calculadora.calcularTrocoCentavos(3700, [], editadas), 1000);
});

test("histórico rejeita devolução anterior ao recebimento, mesmo com saldo final suficiente", () => {
  const ordemIncorreta = [
    { id: "1", tipo: "DEVOLVI" as const, valorCentavos: 500 },
    { id: "2", tipo: "RECEBI" as const, valorCentavos: 1500 },
  ];
  assert.throws(() => conferirPagamento(1000, [], ordemIncorreta), /recebido até aquele momento/);
  const valido = [ordemIncorreta[1], ordemIncorreta[0]];
  assert.doesNotThrow(() => conferirHistoricoDinheiro(valido));
  assert.throws(() => conferirHistoricoDinheiro(valido.filter(movimento => movimento.tipo !== "RECEBI")), /recebido/);
});

test("troca de notas antes de quitar uma conta mista mantém o saldo e exige devolver o troco final", () => {
  const cartao = [{ id: "debito", forma: "DEBITO" as const, valorCentavos: 2000 }];
  const movimentos = [
    { id: "1", tipo: "RECEBI" as const, valorCentavos: 1500 },
    { id: "2", tipo: "DEVOLVI" as const, valorCentavos: 500 },
  ];
  assert.doesNotThrow(() => conferirHistoricoDinheiro(movimentos));
  assert.equal(calculadora.calcularLiquidoDinheiroCentavos(movimentos), 1000);
  assert.equal(calculadora.calcularSaldoRestanteCentavos(3900, cartao, movimentos), 900);
  const substituicao = [...movimentos, { id: "3", tipo: "RECEBI" as const, valorCentavos: 1000 }];
  assert.equal(calculadora.calcularTrocoCentavos(3900, cartao, substituicao), 100);
  assert.throws(() => conferirPagamento(3900, cartao, substituicao), /Devolvi/);
  assert.deepEqual(conferirPagamento(3900, cartao, [
    ...substituicao, { id: "4", tipo: "DEVOLVI", valorCentavos: 100 },
  ]), { dinheiroCentavos: 1900, trocoCentavos: 0 });
});

test("permite devolver toda a nota antes de receber a substituta sem liberar venda não paga", () => {
  const movimentos = [
    { id: "1", tipo: "RECEBI" as const, valorCentavos: 1500 },
    { id: "2", tipo: "DEVOLVI" as const, valorCentavos: 1500 },
  ];
  assert.doesNotThrow(() => conferirHistoricoDinheiro(movimentos));
  assert.equal(calculadora.calcularLiquidoDinheiroCentavos(movimentos), 0);
  assert.throws(() => conferirPagamento(3900, [], movimentos), /incompleto/);
  assert.throws(() => conferirHistoricoDinheiro([
    ...movimentos, { id: "3", tipo: "DEVOLVI", valorCentavos: 1 },
  ]), /recebido/);
});
