const path = require("node:path");
const { verificarBanco } = require("./verificar-ambiente.cjs");

const URL_POSTGRESQL = "https://www.postgresql.org/download/windows/";

async function verificarAntesDeAbrir({ app, BrowserWindow, dialog, shell, carregarConfiguracao }) {
  const caminhoConfiguracao = path.join(app.getPath("userData"), ".env");
  const caminhoContrato = app.isPackaged
    ? path.join(process.resourcesPath, "standalone", "src", "prisma", "contract.json")
    : path.join(app.getAppPath(), "src", "prisma", "contract.json");
  const caminhoServidor = app.isPackaged ? path.join(process.resourcesPath, "standalone", "server.js") : undefined;
  const janela = new BrowserWindow({
    width: 620, height: 420, resizable: false, autoHideMenuBar: true,
    title: "PDV Restaurante do Chef — Verificação inicial",
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  await janela.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html>
    <html lang="pt-BR"><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'none'">
    <title>Verificação inicial</title><style>body{margin:0;padding:32px;font:16px/1.6 'Segoe UI',sans-serif;color:#292d30;background:#f5f3ee}h1{font-size:23px;margin:0 0 12px}p{margin:12px 0}#estado{padding:16px;border:1px solid #d8c79e;border-radius:12px;background:#fff;color:#6b501d;font-weight:600}small{color:#5b5852}</style>
    <h1>Preparando o PDV</h1><p>Vamos conferir a configuração, a conexão com o PostgreSQL, as tabelas e o acesso do gerente.</p>
    <p id="estado" role="status" aria-live="polite">Verificando a configuração…</p>
    <small>O sistema só será aberto depois das verificações. Nenhuma tabela será criada ou alterada.</small></html>`));
  const progresso = texto => {
    if (!janela.isDestroyed()) janela.webContents.executeJavaScript(`document.getElementById('estado').textContent = ${JSON.stringify(texto)}`).catch(() => {});
  };
  try {
    while (!janela.isDestroyed()) {
      try {
        progresso("Verificando a configuração…");
        const variaveis = carregarConfiguracao();
        await verificarBanco({ endereco: variaveis.DATABASE_URL, caminhoContrato, caminhoServidor, progresso });
        return janela.isDestroyed() ? null : variaveis;
      } catch (erro) {
        progresso("Há uma pendência. Confira a orientação para continuar.");
        let repetir = false;
        while (!repetir && !janela.isDestroyed()) {
          const botoes = ["Verificar novamente", "Abrir configuração", "Fechar"];
          if (erro.sugerirInstalacao) botoes.push("Baixar PostgreSQL");
          const { response } = await dialog.showMessageBox(janela, {
            type: "warning", title: "PDV — Preparação necessária", message: "O PDV ainda não pode ser aberto.",
            detail: `${erro.message}\n\nArquivo de configuração: ${caminhoConfiguracao}\n\nDepois de corrigir a pendência, clique em “Verificar novamente”.`,
            buttons: botoes, defaultId: 0, cancelId: 2, noLink: true,
          });
          if (response === 0) repetir = true;
          else if (response === 1) {
            const falha = await shell.openPath(caminhoConfiguracao);
            if (falha) await dialog.showMessageBox(janela, { type: "error", message: "Não foi possível abrir a configuração.", detail: `Abra o arquivo manualmente: ${caminhoConfiguracao}` });
          } else if (response === 3) await shell.openExternal(URL_POSTGRESQL);
          else return null;
        }
      }
    }
    return null;
  } finally {
    // A janela principal será criada em seguida; destruir esta não encerra o aplicativo.
    if (!janela.isDestroyed()) janela.destroy();
  }
}

module.exports = { verificarAntesDeAbrir };
