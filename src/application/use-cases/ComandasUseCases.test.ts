import { test } from "node:test";
import assert from "node:assert/strict";
import { AbrirComandaUseCase } from "./AbrirComandaUseCase";
import { LancarItemComandaUseCase } from "./LancarItemComandaUseCase";
import { CancelarItemComandaUseCase } from "./CancelarItemComandaUseCase";

test("abertura valida e normaliza dados antes de chamar o repositório", async () => {
  let salvo: unknown;
  const caso = new AbrirComandaUseCase({
    async abrir(dados) {
      salvo = dados;
      return { comandaId: 7, codigoDiario: "S261229-0001" };
    },
  });
  const resultado = await caso.executar({
    numeroMesa: 2,
    nomeResponsavel: "  Cliente  ",
    operadorId: 3,
    operadorNome: "  Operador  ",
  });
  assert.deepEqual(salvo, {
    numeroMesa: 2,
    nomeResponsavel: "Cliente",
    operadorId: 3,
    operadorNome: "Operador",
  });
  assert.deepEqual(resultado, { sucesso: true, comandaId: 7, codigoDiario: "S261229-0001" });
});

test("abertura rejeita mesa inválida sem acessar o repositório", async () => {
  let chamadas = 0;
  const caso = new AbrirComandaUseCase({
    async abrir() {
      chamadas++;
      return { comandaId: 1, codigoDiario: "S261229-0001" };
    },
  });
  await assert.rejects(() => caso.executar({
    numeroMesa: 0,
    nomeResponsavel: "Cliente",
    operadorId: 1,
    operadorNome: "Operador",
  }), /Mesa/);
  assert.equal(chamadas, 0);
});

test("lançamento normaliza observação e rejeita quantidade inválida", async () => {
  let salvo: unknown;
  const caso = new LancarItemComandaUseCase({
    async lancar(dados) { salvo = dados; },
  });
  const resultado = await caso.executar({
    comandaId: 1,
    produtoId: 2,
    quantidade: 3,
    observacao: "  Sem cebola  ",
    operadorId: 4,
    operadorNome: "Operador",
  });
  assert.deepEqual(salvo, {
    comandaId: 1,
    produtoId: 2,
    quantidade: 3,
    observacao: "Sem cebola",
    operadorId: 4,
    operadorNome: "Operador",
  });
  assert.deepEqual(resultado, { sucesso: true });
  await assert.rejects(() => caso.executar({
    comandaId: 1,
    produtoId: 2,
    quantidade: 0,
    operadorId: 4,
    operadorNome: "Operador",
  }), /Quantidade/);
});

test("cancelamento só autoriza item de outro operador com PIN gerente válido", async () => {
  let gerenteValidado = false;
  let gerenteAplicado: number | null | undefined;
  const repositorio = {
    async obterAutorItem() { return 8; },
    async cancelar(dados: { gerenteId: number | null }) {
      gerenteAplicado = dados.gerenteId;
      return { sucesso: true as const };
    },
  };
  const caso = new CancelarItemComandaUseCase(repositorio, {
    async validar(pin) {
      gerenteValidado = true;
      return pin === "1234" ? 9 : null;
    },
  });

  const pendente = await caso.executar({ itemId: 3, operadorId: 4, operadorNome: "Operador" });
  assert.equal(pendente.sucesso, false);
  assert.equal(!pendente.sucesso && pendente.exigePinGerente, true);
  assert.equal(gerenteValidado, false);

  const invalido = await caso.executar({
    itemId: 3,
    operadorId: 4,
    operadorNome: "Operador",
    pinGerente: "0000",
  });
  assert.equal(invalido.sucesso, false);
  assert.equal(gerenteAplicado, undefined);

  const autorizado = await caso.executar({
    itemId: 3,
    operadorId: 4,
    operadorNome: "Operador",
    pinGerente: "1234",
  });
  assert.deepEqual(autorizado, { sucesso: true });
  assert.equal(gerenteAplicado, 9);
});
