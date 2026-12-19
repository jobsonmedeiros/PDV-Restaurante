// Evita o bloqueio observado no compilador NSIS ao receber o script pela entrada padrão.
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const util = require("builder-util/out/util");
const original = util.spawnAndWriteWithOutput;

util.spawnAndWriteWithOutput = async (comando, argumentos, codigo, opcoes) => {
  if (!/makensis(?:\.exe)?$/i.test(comando) || argumentos.at(-1) !== "-") {
    return original(comando, argumentos, codigo, opcoes);
  }
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "pdv-nsis-arquivo-"));
  const script = path.join(pasta, "instalador.nsi");
  try {
    await fs.writeFile(script, codigo, "utf8");
    console.log("Compilando NSIS a partir de arquivo.");
    return await original(comando, ["-NOCD", ...argumentos.slice(0, -1), script], "", opcoes);
  } finally {
    await fs.unlink(script).catch(() => {});
    await fs.rmdir(pasta).catch(() => {});
  }
};
