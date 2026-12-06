import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import pg from "pg";
import { limparDadosTeste, contarRegistros, tabelasOperacionais, validarDestino } from "./limpeza-dados-teste.mjs";

test("limpeza rejeita destino remoto, parâmetros de conexão e bancos administrativos", () => {
  for (const url of ["postgres://usuario@exemplo.com/restaurante", "postgres://usuario@localhost/postgres",
    "postgres://usuario@localhost/template1", "postgres://usuario@localhost/restaurante?host=exemplo.com"])
    assert.throws(() => validarDestino(url));
  assert.equal(validarDestino("postgres://usuario@127.0.0.1/restaurante").database, "restaurante");
});

async function comTabelasTemporarias(executar) {
  const destino = validarDestino(process.env.DATABASE_URL || "");
  const conexao = new pg.Client({ ...destino, connectionTimeoutMillis: 10000 });
  await conexao.connect();
  try {
    await conexao.query("BEGIN");
    const preservadas = ["ConfiguracaoRestaurante", "Usuario", "Produto", "CategoriaProduto", "Mesa"];
    for (const tabela of [...tabelasOperacionais, ...preservadas]) {
      await conexao.query(`CREATE TEMP TABLE "${tabela}" (id integer PRIMARY KEY, referencia integer, valor text)`);
      await conexao.query(`INSERT INTO pg_temp."${tabela}" VALUES (1, 1, 'preservar')`);
    }
    for (const [origem, alvo] of [["EventoCedula", "Pagamento"], ["Pagamento", "Comanda"],
      ["ItemComanda", "Comanda"], ["Comanda", "TurnoCaixa"], ["MovimentacaoCaixa", "TurnoCaixa"],
      ["SessaoAcesso", "Usuario"], ["LogAuditoria", "Usuario"]]) {
      await conexao.query(`ALTER TABLE pg_temp."${origem}" ADD FOREIGN KEY (referencia) REFERENCES pg_temp."${alvo}"(id)`);
    }
    // Todas as consultas de tabelas são redirecionadas a pg_temp. Nenhuma tabela real é apagada.
    // O commit da rotina é um savepoint; a transação externa sempre termina em rollback.
    const cliente = { query(sql) {
      if (sql === "BEGIN") return conexao.query("SAVEPOINT limpeza");
      if (sql === "COMMIT") return conexao.query("RELEASE SAVEPOINT limpeza");
      if (sql === "ROLLBACK") return conexao.query("ROLLBACK TO SAVEPOINT limpeza");
      return conexao.query(sql.replaceAll('public."', 'pg_temp."'));
    } };
    await executar({ cliente, conexao, banco: destino.database, preservadas });
  } finally {
    await conexao.query("ROLLBACK");
    await conexao.end();
  }
}

test("limpeza só apaga operações após backup e preserva cadastros com chaves estrangeiras", async () => {
  await comTabelasTemporarias(async ({ cliente, conexao, banco, preservadas }) => {
    let backups = 0;
    await limparDadosTeste(cliente, { bancoConfirmado: banco, criarBackup: async () => {
      backups++;
      assert.equal((await contarRegistros(cliente)).Pagamento, 1);
      return true;
    } });
    assert.equal(backups, 1);
    assert.ok(Object.values(await contarRegistros(cliente)).every(n => n === 0));
    for (const tabela of preservadas) {
      assert.equal((await conexao.query(`SELECT valor FROM pg_temp."${tabela}"`)).rows[0].valor, "preservar");
    }
  });
});

test("falha de backup ou confirmação de outro banco não apaga registros", async () => {
  await comTabelasTemporarias(async ({ cliente, banco }) => {
    const antes = await contarRegistros(cliente);
    await assert.rejects(() => limparDadosTeste(cliente, { bancoConfirmado: banco, criarBackup: async () => false }), /Backup/);
    assert.deepEqual(await contarRegistros(cliente), antes);
    await assert.rejects(() => limparDadosTeste(cliente, { bancoConfirmado: banco + "_errado", criarBackup: async () => true }), /diferente/);
    assert.deepEqual(await contarRegistros(cliente), antes);
  });
});

test("erro no meio da limpeza reverte inclusive pagamentos já apagados", async () => {
  await comTabelasTemporarias(async ({ cliente, conexao, banco }) => {
    // Esta FK simula um impedimento descoberto depois de excluir pagamentos e itens.
    await conexao.query('CREATE TEMP TABLE "Impedimento" (comanda integer REFERENCES pg_temp."Comanda"(id))');
    await conexao.query('INSERT INTO pg_temp."Impedimento" VALUES (1)');
    const antes = await contarRegistros(cliente);
    await assert.rejects(() => limparDadosTeste(cliente, { bancoConfirmado: banco, criarBackup: async () => true }), { code: "23503" });
    assert.deepEqual(await contarRegistros(cliente), antes);
  });
});
