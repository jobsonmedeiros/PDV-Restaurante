import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularDinheiroTurno } from "./CalculadoraTurno";
test("RN05: fundo + vendas + reforços − sangrias − devoluções", () => {
  assert.equal(
    calcularDinheiroTurno(
      10000,
      [{ valorCentavos: 4500 }],
      [
        { tipo: "REFORCO", valorCentavos: 2000 },
        { tipo: "SANGRIA", valorCentavos: 3000 },
        { tipo: "DEVOLUCAO", valorCentavos: 1000 },
      ],
    ),
    12500,
  );
});
