import { test } from "node:test";
import assert from "node:assert/strict";
import { SugestoesTroco } from "./SugestoesTroco";

test("troco de 7 sugere receber mais 3; troco de 25 mais 5, sem inventar nota de 30", () => {
  assert.deepEqual(SugestoesTroco.calcular(700).troca, { valorExtraCentavos: 300, trocoCentavos: 1000 });
  assert.deepEqual(SugestoesTroco.calcular(2500).troca, { valorExtraCentavos: 500, trocoCentavos: 3000 });
  assert.deepEqual(SugestoesTroco.calcular(3000).composicao.map(p => p.valorCentavos), [2000, 1000]);
});

test("composição preserva centavos raros, aceita notas de 200 e não sugere após quitar troco", () => {
  const resultado = SugestoesTroco.calcular(28793);
  const composto = resultado.composicao.reduce((total, p) => total + p.valorCentavos * p.quantidade, 0);
  assert.equal(composto + resultado.centavosSemMoedaComum, 28793);
  assert.equal(resultado.centavosSemMoedaComum, 3);
  assert.equal(resultado.composicao[0].valorCentavos, 20000);
  assert.equal(SugestoesTroco.calcular(0).troca, null);
  for (const valor of [-1, 1.5, NaN, Infinity, 2147483648]) assert.deepEqual(SugestoesTroco.calcular(valor).composicao, []);
});
