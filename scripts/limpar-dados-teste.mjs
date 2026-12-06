import { config } from "dotenv";
import pg from "pg";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { contarRegistros, limparDadosTeste, validarDestino } from "./lib/limpeza-dados-teste.mjs";

const raiz = fileURLToPath(new URL("../", import.meta.url));
config({ path: resolve(raiz, ".env"), quiet: true });

async function criarBackup() {
  return new Promise((resolver, rejeitar) => {
    const processo = spawn(process.execPath, [resolve(raiz, "scripts/backup-diario.mjs")], {
      cwd: raiz, env: process.env, stdio: "inherit", shell: false,
    });
    processo.once("error", rejeitar);
    processo.once("exit", codigo => codigo === 0 ? resolver(true) : rejeitar(new Error("Backup falhou. Limpeza cancelada.")));
  });
}

async function executar() {
  const argumentos = process.argv.slice(2);
  if (argumentos.some(a => !["--simular", "--executar"].includes(a)) || argumentos.length > 1) {
    throw new Error("Use --simular (padrão) ou --executar.");
  }
  const destino = validarDestino(process.env.DATABASE_URL || "");
  const cliente = new pg.Client({ ...destino, connectionTimeoutMillis: 10000, application_name: "pdv-limpeza-inicial" });
  try {
    await cliente.connect();
    console.log(`Banco local: ${destino.database} (${destino.host}:${destino.port})`);
    console.table(await contarRegistros(cliente));
    console.log("Preservados: produtos, categorias, mesas, operadores, PINs e configuração.");
    if (!argumentos.includes("--executar")) {
      console.log("SIMULAÇÃO: nenhum dado alterado. Para limpar, pare o PDV e abra scripts/limpar-dados-teste.bat.");
      return;
    }
    if (!process.stdin.isTTY) throw new Error("Execute em um terminal interativo para confirmar a limpeza.");
    console.log("Feche o PDV e todas as abas antes de continuar. Use somente antes do primeiro atendimento real.");
    console.log("Serão apagados lançamentos, pagamentos, turnos, movimentos, auditoria e sessões, após backup obrigatório.");
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    let resposta;
    try { resposta = await terminal.question(`Digite LIMPAR ${destino.database} para confirmar: `); }
    finally { terminal.close(); }
    if (resposta !== `LIMPAR ${destino.database}`) { console.log("Cancelado. Nenhum dado alterado."); return; }
    await limparDadosTeste(cliente, { bancoConfirmado: destino.database, criarBackup });
    console.log("Dados de teste apagados. Backup preservado. Entre novamente e abra um novo turno para começar.");
  } finally { await cliente.end(); }
}

executar().catch(erro => {
  console.error("Limpeza não concluída: " + (erro instanceof Error ? erro.message : "falha inesperada"));
  process.exitCode = 1;
});
