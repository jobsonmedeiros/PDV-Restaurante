const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { verificarBanco } = require("./verificar-ambiente.cjs");

async function preparar(t, opcoes = {}) {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "pdv-verificacao-"));
  t.after(() => fs.rm(pasta, { recursive: true, force: true }));
  const caminhoContrato = path.join(pasta, "contract.json");
  await fs.writeFile(caminhoContrato, JSON.stringify({ domain: { namespaces: { public: { models: {
    Usuario: { storage: { namespaceId: "public", table: "Usuario", fields: { id: { column: "id" }, ativo: { column: "ativo" }, perfil: { column: "perfil" } } } },
    Produto: { storage: { namespaceId: "public", table: "Produto", fields: { id: { column: "id" } } } },
  } } } } }));
  const consultas = [];
  let encerrou = false;
  let criado = false;
  const cliente = {
    on() {},
    async connect() { if (opcoes.erroConexao) throw opcoes.erroConexao; },
    async query(sql) {
      consultas.push(sql);
      if (sql === "BEGIN READ ONLY") return { rows: [] };
      if (sql.startsWith("SHOW")) return { rows: [{ server_version_num: opcoes.versao || "150000" }] };
      if (sql.includes("pg_catalog.pg_class")) return { rows: [
        ...["id", "ativo", "perfil"].filter(coluna => coluna !== opcoes.semColuna).map(coluna => ({ esquema: "public", tabela: "Usuario", coluna })),
        ...opcoes.semTabela ? [] : [{ esquema: "public", tabela: "Produto", coluna: "id" }],
      ] };
      if (sql.includes("has_table_privilege")) return { rows: [{ permitido: !opcoes.semPermissao }] };
      if (sql.includes('FROM "public"."Usuario"')) return { rows: opcoes.semGerente ? [] : [{ existe: 1 }] };
      throw new Error("Consulta inesperada: " + sql);
    },
    async end() { encerrou = true; },
  };
  return {
    consultas,
    encerrou: () => encerrou,
    criado: () => criado,
    executar: () => verificarBanco({ caminhoContrato, endereco: opcoes.endereco || "postgresql://operador:segredo@localhost:5432/pdv", criarCliente: () => { criado = true; return cliente; } }),
    caminhoContrato,
  };
}

test("banco pronto: confere estrutura, permissões e gerente usando somente leitura", async t => {
  const banco = await preparar(t);
  await banco.executar();
  assert.equal(banco.consultas[0], "BEGIN READ ONLY");
  assert.ok(banco.consultas.every(sql => /^(BEGIN READ ONLY|SHOW |SELECT )/.test(sql)));
  assert.ok(banco.consultas.some(sql => sql.includes('FROM "public"."Usuario"')));
  assert.equal(banco.encerrou(), true);
});

for (const [nome, opcoes, codigo] of [
  ["tabela ausente", { semTabela: true }, "ESTRUTURA"],
  ["coluna ausente", { semColuna: "perfil" }, "ESTRUTURA"],
  ["PostgreSQL antigo", { versao: "140000" }, "VERSAO"],
  ["permissão insuficiente", { semPermissao: true }, "PERMISSOES"],
  ["nenhum gerente ativo", { semGerente: true }, "GERENTE"],
]) {
  test(`${nome}: bloqueia a abertura e fecha a conexão`, async t => {
    const banco = await preparar(t, opcoes);
    await assert.rejects(banco.executar(), erro => erro.codigo === codigo);
    if (codigo === "ESTRUTURA" || codigo === "VERSAO") assert.ok(!banco.consultas.some(sql => sql.includes('FROM "public"."Usuario"')));
    assert.equal(banco.encerrou(), true);
  });
}

for (const [codigo, trecho] of [["28P01", "senha"], ["3D000", "não existe"]]) {
  test(`${codigo}: explica o erro sem expor credenciais`, async t => {
    const banco = await preparar(t, { erroConexao: Object.assign(new Error("postgresql://operador:segredo@localhost/pdv"), { code: codigo }) });
    await assert.rejects(banco.executar(), erro => erro.message.includes(trecho) && !erro.message.includes("segredo"));
    assert.equal(banco.consultas.length, 0);
    assert.equal(banco.encerrou(), true);
  });
}

test("conexão local recusada sugere instalação, sem afirmar que PostgreSQL está ausente", async t => {
  const banco = await preparar(t, { erroConexao: Object.assign(new Error(), { code: "ECONNREFUSED" }) });
  await assert.rejects(banco.executar(), erro => erro.sugerirInstalacao === true && erro.message.includes("serviço"));
});

test("servidor remoto indisponível orienta verificar rede, sem exigir PostgreSQL local", async t => {
  const banco = await preparar(t, { endereco: "postgresql://operador:segredo@servidor:5432/pdv", erroConexao: Object.assign(new Error(), { code: "ECONNREFUSED" }) });
  await assert.rejects(banco.executar(), erro => !erro.sugerirInstalacao && erro.message.includes("rede"));
});

test("URL inválida bloqueia antes de criar o cliente", async t => {
  const banco = await preparar(t, { endereco: "mysql://operador:segredo@localhost/pdv" });
  await assert.rejects(banco.executar(), erro => erro.codigo === "CONFIGURACAO");
  assert.equal(banco.criado(), false);
});

test("contrato ausente bloqueia sem acessar o banco", async t => {
  const banco = await preparar(t);
  await fs.unlink(banco.caminhoContrato);
  await assert.rejects(banco.executar(), erro => erro.codigo === "PACOTE");
  assert.equal(banco.criado(), false);
});
