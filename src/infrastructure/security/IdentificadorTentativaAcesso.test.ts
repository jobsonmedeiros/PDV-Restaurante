import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarChaveTentativaGerente,
  criarChaveTentativaLogin,
} from "./IdentificadorTentativaAcesso";

test("tentativas de login são limitadas por operador quando ele foi selecionado", () => {
  assert.equal(criarChaveTentativaLogin(12), "login:12");
  assert.notEqual(criarChaveTentativaLogin(12), criarChaveTentativaLogin(13));
  assert.equal(criarChaveTentativaLogin(), "login:anonimo");
});

test("tentativas de PIN gerente são limitadas pela sessão solicitante", () => {
  assert.equal(criarChaveTentativaGerente(12), "autorizacao-gerente:12");
  assert.notEqual(criarChaveTentativaGerente(12), criarChaveTentativaGerente(13));
});

test("chaves rejeitam identificadores inválidos", () => {
  assert.throws(() => criarChaveTentativaLogin(0), /inválido/);
  assert.throws(() => criarChaveTentativaGerente(Number.NaN), /inválido/);
});
