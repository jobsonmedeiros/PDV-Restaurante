// Somente dados operacionais. Cadastros, configuração e sequências são preservados.
export const tabelasOperacionais = [
  "ConsumoEquipe", "EventoCedula", "Pagamento", "ItemComanda", "Comanda", "MovimentacaoCaixa",
  "TurnoCaixa", "LogAuditoria", "SessaoAcesso", "TentativaAcesso",
];
const tabelasPreservadas = ["ConfiguracaoRestaurante", "Usuario", "Produto", "CategoriaProduto", "Mesa"];
const nomeTabela = nome => `public."${nome}"`;

export function validarDestino(conexao) {
  const url = new URL(conexao);
  if (!["postgres:", "postgresql:"].includes(url.protocol)
    || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error("A limpeza aceita somente PostgreSQL local.");
  }
  if (url.search) throw new Error("Remova parâmetros extras de DATABASE_URL antes da limpeza.");
  const banco = decodeURIComponent(url.pathname.slice(1));
  if (!banco || ["postgres", "template0", "template1"].includes(banco.toLowerCase())) {
    throw new Error("Informe o banco do restaurante, nunca um banco administrativo.");
  }
  return { host: url.hostname.replace(/^\[|\]$/g, ""), port: Number(url.port || 5432),
    database: banco, user: decodeURIComponent(url.username), password: decodeURIComponent(url.password) };
}

export async function contarRegistros(cliente) {
  const contagens = {};
  for (const tabela of tabelasOperacionais) {
    const resultado = await cliente.query(`SELECT count(*)::integer AS quantidade FROM ${nomeTabela(tabela)}`);
    contagens[tabela] = resultado.rows[0].quantidade;
  }
  return contagens;
}

export async function limparDadosTeste(cliente, { bancoConfirmado, criarBackup }) {
  if (!bancoConfirmado || typeof criarBackup !== "function") throw new Error("Confirmação e backup são obrigatórios.");
  await cliente.query("BEGIN");
  try {
    const destino = await cliente.query("SELECT current_database() AS banco");
    if (destino.rows[0].banco !== bancoConfirmado) throw new Error("O banco conectado é diferente do banco confirmado.");
    await cliente.query("SET LOCAL lock_timeout = '10s'");
    await cliente.query('SELECT id FROM public."ConfiguracaoRestaurante" WHERE id = 1 FOR UPDATE');
    // Bloqueia gravações durante o backup; pg_dump continua podendo ler.
    await cliente.query(`LOCK TABLE ${[...tabelasOperacionais, ...tabelasPreservadas].map(nomeTabela).join(", ")} IN SHARE ROW EXCLUSIVE MODE`);
    const contagens = await contarRegistros(cliente);
    if (await criarBackup() !== true) throw new Error("Backup não confirmado. Nenhum registro foi apagado.");
    for (const tabela of tabelasOperacionais) await cliente.query(`DELETE FROM ${nomeTabela(tabela)}`);
    if (Object.values(await contarRegistros(cliente)).some(quantidade => quantidade !== 0)) {
      throw new Error("Ainda existem dados operacionais. A limpeza foi revertida.");
    }
    await cliente.query("COMMIT");
    return contagens;
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  }
}
