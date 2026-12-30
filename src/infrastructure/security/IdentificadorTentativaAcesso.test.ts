import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarChaveTentativaGerente,
  criarChaveTentativaIp,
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

test("chaves por IP usam o primeiro endereço válido, sanitizam caracteres e caem em local", () => {
  assert.equal(criarChaveTentativaIp("login", "203.0.113.10, 10.0.0.1"), "ip:login:203.0.113.10");
  assert.equal(criarChaveTentativaIp("autorizacao-gerente", "2001:db8::1"), "ip:autorizacao-gerente:2001:db8::1");
  assert.equal(criarChaveTentativaIp("login", "192.168.0.5<>!"), "ip:login:192.168.0.5");
  assert.equal(criarChaveTentativaIp("login", ""), "ip:login:local");
  assert.equal(criarChaveTentativaIp("autorizacao-gerente", null), "ip:autorizacao-gerente:local");
});