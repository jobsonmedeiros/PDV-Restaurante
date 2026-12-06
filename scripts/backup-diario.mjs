import "dotenv/config";
import { mkdirSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const raiz = resolve(import.meta.dirname, "..");
const url = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)) throw new Error("Este script é destinado ao PostgreSQL local.");
let executavel = process.env.PG_DUMP_PATH || "pg_dump";
const instalacoes = "C:/Program Files/PostgreSQL";
if (!process.env.PG_DUMP_PATH && existsSync(instalacoes)) {
  const versoes = readdirSync(instalacoes).sort((a,b) => Number(b)-Number(a));
  executavel = versoes.map(v => join(instalacoes, v, "bin", "pg_dump.exe")).find(existsSync) || executavel;
}
const pasta = resolve(process.env.PDV_BACKUP_DIR || join(raiz, "backups"));
mkdirSync(pasta, { recursive: true });
const arquivo = join(pasta, "restaurante-" + new Date().toISOString().replaceAll(":", "-") + ".dump");
const resultado = spawnSync(executavel, ["--format=custom", "--no-password", "--file", arquivo], { shell: false,
  env: { ...process.env, PGHOST: url.hostname, PGPORT: url.port || "5432", PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: decodeURIComponent(url.pathname.slice(1)) }, encoding: "utf8" });
if (resultado.error || resultado.status !== 0 || !existsSync(arquivo) || !statSync(arquivo).size) {
  console.error("Backup não concluído. Verifique o serviço PostgreSQL e PG_DUMP_PATH."); process.exit(1);
}
const leitor = executavel.replace(/pg_dump(\.exe)?$/i, "pg_restore$1");
const verificacao = spawnSync(leitor, ["--list", arquivo], { shell: false, encoding: "utf8" });
if (verificacao.error || verificacao.status !== 0 || !verificacao.stdout?.includes("TABLE DATA")) {
  console.error("Arquivo gerado, mas a verificação do catálogo de restauração falhou."); process.exit(1);
}
console.log("Backup criado e catálogo verificado: " + arquivo);
