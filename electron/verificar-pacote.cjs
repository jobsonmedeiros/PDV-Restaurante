const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");

async function listarArquivos(pasta, prefixo = "") {
  const arquivos = [];
  for (const entrada of await fs.readdir(pasta, { withFileTypes: true })) {
    const relativo = path.join(prefixo, entrada.name);
    if (entrada.isDirectory()) {
      arquivos.push(...await listarArquivos(path.join(pasta, entrada.name), relativo));
    } else {
      arquivos.push(relativo);
    }
  }
  return arquivos;
}

module.exports = async function verificarPacote(contexto) {
  const build = path.join(contexto.packager.projectDir, ".next");
  const servidor = path.join(contexto.appOutDir, "resources", "standalone");
  const origem = path.join(build, "static");
  const destino = path.join(servidor, ".next", "static");
  const aplicativo = path.join(contexto.appOutDir, "resources", "app");
  for (const arquivo of ["main.js", "inicializacao.cjs", "verificar-ambiente.cjs"]) {
    const original = await fs.readFile(path.join(contexto.packager.projectDir, "electron", arquivo));
    const copia = await fs.readFile(path.join(aplicativo, arquivo));
    if (!original.equals(copia)) throw new Error(`Inicialização desatualizada no pacote: ${arquivo}`);
  }
  const { createRequire } = require("node:module");
  createRequire(path.join(servidor, "server.js")).resolve("pg");
  const dependenciasExtras = await fs.readdir(path.join(aplicativo, "node_modules")).catch(erro => {
    if (erro.code === "ENOENT") return [];
    throw erro;
  });
  if (dependenciasExtras.length) throw new Error("O aplicativo Electron está duplicando dependências que devem ficar apenas no servidor standalone.");
  console.log("[Pacote PDV] Aplicativo Electron sem dependências duplicadas.");
  const contratoOriginal = await fs.readFile(path.join(contexto.packager.projectDir, "src", "prisma", "contract.json"));
  const contratoPacote = await fs.readFile(path.join(servidor, "src", "prisma", "contract.json"));
  if (!contratoOriginal.equals(contratoPacote)) throw new Error("Contrato do banco desatualizado no pacote.");
  const identificador = await fs.readFile(path.join(build, "BUILD_ID"), "utf8");
  const identificadorPacote = await fs.readFile(path.join(servidor, ".next", "BUILD_ID"), "utf8");
  if (identificador !== identificadorPacote) {
    throw new Error("O servidor empacotado pertence a outro build do Next.js.");
  }

  const arquivos = await listarArquivos(origem);
  const estilos = [];
  for (const arquivo of arquivos) {
    const original = await fs.readFile(path.join(origem, arquivo));
    const copia = await fs.readFile(path.join(destino, arquivo));
    if (!original.equals(copia)) {
      throw new Error(`Arquivo estático diferente do build: ${arquivo}`);
    }
    if (arquivo.endsWith(".css")) {
      estilos.push(original.toString("utf8"));
      console.log(`[Pacote PDV] CSS ${arquivo}: SHA-256 ${createHash("sha256").update(copia).digest("hex")}`);
    }
  }
  const css = estilos.join("\n");
  for (const classe of ["flex", "grid", "bg-white", "bg-slate-100"]) {
    if (!new RegExp(`\\.${classe}\\s*\\{`).test(css)) {
      throw new Error(`CSS sem a classe Tailwind .${classe}. Confira globals.css, @source e PostCSS antes de gerar o instalador.`);
    }
  }
  console.log(`[Pacote PDV] Build ${identificador.trim()}: ${arquivos.length} arquivos estáticos conferidos, incluindo ${estilos.length} CSS com Tailwind.`);
};
