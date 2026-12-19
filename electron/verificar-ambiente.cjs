const fs = require("node:fs/promises");
const { createRequire } = require("node:module");

class FalhaRequisito extends Error {
  constructor(codigo, mensagem, sugerirInstalacao = false) {
    super(mensagem);
    this.codigo = codigo;
    this.sugerirInstalacao = sugerirInstalacao;
  }
}

function validarEndereco(endereco) {
  try {
    const url = new URL(endereco);
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || url.pathname.length < 2) throw new Error();
    if (url.username === "user" && url.password === "password") throw new Error();
    return url;
  } catch {
    throw new FalhaRequisito("CONFIGURACAO", "Configure DATABASE_URL no arquivo .env com o endereço, nome do banco, usuário e senha do PostgreSQL.");
  }
}

function traduzirFalhaBanco(erro, local) {
  if (erro instanceof FalhaRequisito) return erro;
  const mensagens = {
    "28P01": "O PostgreSQL recusou o usuário ou a senha. Corrija DATABASE_URL no arquivo .env.",
    "28000": "O PostgreSQL recusou este acesso. Confira o usuário e as regras de conexão do servidor.",
    "3D000": "O PostgreSQL respondeu, mas o banco configurado não existe. Restaure o banco do restaurante ou solicite sua preparação ao responsável técnico.",
    "42501": "O usuário do banco não tem as permissões necessárias. Solicite ao responsável técnico a liberação do acesso ao banco do PDV.",
    ENOTFOUND: "O endereço do servidor PostgreSQL não foi encontrado. Confira DATABASE_URL e a conexão de rede.",
    EAI_AGAIN: "Não foi possível localizar o servidor PostgreSQL. Verifique a rede e tente novamente.",
    "57P03": "O PostgreSQL ainda está iniciando ou está em manutenção. Aguarde e verifique novamente.",
  };
  const indisponivel = ["ECONNREFUSED", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(erro.code);
  const mensagem = mensagens[erro.code] || (local
    ? "Não foi possível conectar ao PostgreSQL desta máquina. Verifique se o PostgreSQL 15 ou superior está instalado, se o serviço está iniciado e se a porta e DATABASE_URL estão corretas."
    : "Não foi possível conectar ao PostgreSQL configurado. Verifique o servidor, a rede, a porta, as regras de acesso e DATABASE_URL.");
  return new FalhaRequisito("CONEXAO", mensagem, local && (indisponivel || !erro.code));
}

function obterTabelas(contrato) {
  const tabelas = [];
  for (const namespace of Object.values(contrato.domain?.namespaces || {})) {
    for (const modelo of Object.values(namespace.models || {})) {
      const armazenamento = modelo.storage;
      if (!armazenamento?.namespaceId || !armazenamento.table || !armazenamento.fields) {
        throw new FalhaRequisito("PACOTE", "O contrato do banco está incompleto. Reinstale o PDV usando o instalador atualizado.");
      }
      tabelas.push({ esquema: armazenamento.namespaceId, nome: armazenamento.table, colunas: Object.values(armazenamento.fields).map(campo => campo.column) });
    }
  }
  if (!tabelas.length) throw new FalhaRequisito("PACOTE", "O contrato do banco não contém tabelas. Reinstale o PDV usando o instalador atualizado.");
  return tabelas;
}

async function verificarBanco({ endereco, caminhoContrato, caminhoServidor, progresso = () => {}, criarCliente }) {
  const url = validarEndereco(endereco);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  progresso("Conferindo os arquivos necessários ao banco…");
  let tabelas;
  try {
    tabelas = obterTabelas(JSON.parse(await fs.readFile(caminhoContrato, "utf8")));
  } catch (erro) {
    if (erro instanceof FalhaRequisito) throw erro;
    throw new FalhaRequisito("PACOTE", "O arquivo de estrutura do banco está ausente ou inválido. Reinstale o PDV usando o instalador atualizado.");
  }
  let cliente;
  try {
    const fabrica = criarCliente || (configuracao => new (createRequire(caminhoServidor || __filename)("pg").Client)(configuracao));
    cliente = fabrica({ connectionString: endereco, connectionTimeoutMillis: 5000, query_timeout: 5000, statement_timeout: 5000, application_name: "Restaurante do Chef - verificacao inicial" });
  } catch {
    throw new FalhaRequisito("PACOTE", "O componente de conexão com o banco não foi encontrado. Reinstale o PDV usando o instalador atualizado.");
  }
  let erroConexao;
  cliente.on("error", erro => { erroConexao = erro; });
  try {
    progresso("Verificando a conexão com o PostgreSQL…");
    await cliente.connect();
    // Todas as consultas desta verificação são executadas em uma transação somente de leitura.
    await cliente.query("BEGIN READ ONLY");
    const versao = await cliente.query("SHOW server_version_num");
    if (Number(versao.rows[0]?.server_version_num) < 150000) {
      throw new FalhaRequisito("VERSAO", "Este PDV precisa do PostgreSQL 15 ou superior. Solicite ao responsável técnico a atualização com backup do banco.", local);
    }
    progresso("Conferindo as tabelas e colunas do PDV…");
    const esquemas = [...new Set(tabelas.map(tabela => tabela.esquema))];
    const estrutura = await cliente.query(`SELECT n.nspname AS esquema, c.relname AS tabela, a.attname AS coluna
      FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
      WHERE n.nspname = ANY($1::text[]) AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped`, [esquemas]);
    const existentes = new Map();
    for (const linha of estrutura.rows) {
      const chave = `${linha.esquema}.${linha.tabela}`;
      if (!existentes.has(chave)) existentes.set(chave, new Set());
      existentes.get(chave).add(linha.coluna);
    }
    const faltas = [];
    for (const tabela of tabelas) {
      const chave = `${tabela.esquema}.${tabela.nome}`;
      const colunas = existentes.get(chave);
      if (!colunas) faltas.push(`Tabela: ${chave}`);
      else for (const coluna of tabela.colunas) if (!colunas.has(coluna)) faltas.push(`Coluna: ${chave}.${coluna}`);
    }
    if (faltas.length) {
      const resumo = faltas.slice(0, 10).join("\n") + (faltas.length > 10 ? `\nE mais ${faltas.length - 10} pendência(s) de estrutura.` : "");
      throw new FalhaRequisito("ESTRUTURA", `O banco existe, mas a estrutura está incompleta ou desatualizada.\n\n${resumo}\n\nSolicite ao responsável técnico a restauração ou atualização do banco para esta versão do PDV. Nenhuma tabela foi criada ou alterada.`);
    }
    progresso("Verificando as permissões de acesso…");
    for (const tabela of tabelas) {
      const identificador = nome => '"' + nome.replaceAll('"', '""') + '"';
      const nome = `${identificador(tabela.esquema)}.${identificador(tabela.nome)}`;
      const permissoes = await cliente.query(`SELECT has_schema_privilege($1, 'USAGE') AND
        has_table_privilege($2, 'SELECT') AND has_table_privilege($2, 'INSERT') AND
        has_table_privilege($2, 'UPDATE') AND has_table_privilege($2, 'DELETE') AS permitido`, [tabela.esquema, nome]);
      if (!permissoes.rows[0]?.permitido) throw new FalhaRequisito("PERMISSOES", `O usuário do banco não tem acesso de leitura e gravação à tabela ${tabela.esquema}.${tabela.nome}. Solicite a correção das permissões ao responsável técnico.`);
    }
    progresso("Verificando se há um gerente ativo…");
    const gerentes = await cliente.query(`SELECT 1 FROM "public"."Usuario" WHERE "ativo" = true AND "perfil" = 'GERENTE' LIMIT 1`);
    if (!gerentes.rows.length) throw new FalhaRequisito("GERENTE", "O banco está acessível, mas não há gerente ativo. Solicite ao responsável técnico a configuração inicial ou recuperação do gerente antes de abrir o PDV. Nenhum usuário ou PIN foi criado automaticamente.");
    if (erroConexao) throw erroConexao;
  } catch (erro) {
    throw traduzirFalhaBanco(erro, local);
  } finally {
    await cliente.end().catch(() => {});
  }
}

module.exports = { FalhaRequisito, verificarBanco, obterTabelas, validarEndereco };
