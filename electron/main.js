const { app, BrowserWindow, dialog, shell } = require("electron");
const { verificarAntesDeAbrir } = require("./inicializacao.cjs");
const { spawn, execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const http = require("http");
const net = require("net");

const PORTA = 3000;
const ENDERECO_LOGIN = `http://127.0.0.1:${PORTA}/login`;
let janelaPrincipal = null;
let processoServidor = null;
let erroServidor = null;
let encerramentoIniciado = false;
let inicializando = true;

function carregarVariaveisAmbiente() {
  const pastaConfiguracao = app.getPath("userData");
  const caminhoEnv = path.join(pastaConfiguracao, ".env");
  const caminhoModelo = app.isPackaged
    ? path.join(process.resourcesPath, "config", ".env.example")
    : path.join(app.getAppPath(), ".env.example");

  fs.mkdirSync(pastaConfiguracao, { recursive: true });
  if (!fs.existsSync(caminhoEnv)) {
    if (!fs.existsSync(caminhoModelo)) throw new Error("O modelo .env.example não foi empacotado.");
    fs.copyFileSync(caminhoModelo, caminhoEnv);
    throw new Error(`Arquivo de configuração criado em ${caminhoEnv}. Edite DATABASE_URL e abra o PDV novamente.`);
  }

  const variaveis = {};
  for (const linha of fs.readFileSync(caminhoEnv, "utf8").split(/\r?\n/)) {
    const texto = linha.trim();
    if (!texto || texto.startsWith("#")) continue;
    const separador = texto.indexOf("=");
    if (separador < 1) continue;
    const chave = texto.slice(0, separador).trim();
    let valor = texto.slice(separador + 1).trim();
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(chave)) variaveis[chave] = valor;
  }

  if (!variaveis.DATABASE_URL || variaveis.DATABASE_URL.includes("user:password")) {
    throw new Error(`Configure DATABASE_URL no arquivo ${caminhoEnv}.`);
  }
  return variaveis;
}

function verificarPortaLivre() {
  return new Promise((resolver, rejeitar) => {
    const servidorTeste = net.createServer();
    servidorTeste.once("error", erro => rejeitar(new Error(
      erro.code === "EADDRINUSE" ? `A porta ${PORTA} já está em uso.` : erro.message
    )));
    servidorTeste.listen(PORTA, "0.0.0.0", () => {
      servidorTeste.close(erro => erro ? rejeitar(erro) : resolver());
    });
  });
}

function consultarLogin() {
  return new Promise(resolver => {
    const requisicao = http.get(ENDERECO_LOGIN, resposta => {
      resposta.resume();
      resolver(resposta.statusCode === 200);
    });
    requisicao.setTimeout(1500, () => requisicao.destroy());
    requisicao.once("error", () => resolver(false));
  });
}

async function aguardarServidorPronto() {
  const limite = Date.now() + 60000;
  while (Date.now() < limite) {
    if (erroServidor) throw erroServidor;
    if (!processoServidor || processoServidor.exitCode !== null) {
      throw new Error("O servidor Next.js encerrou antes de responder.");
    }
    if (await consultarLogin()) return;
    await new Promise(resolver => setTimeout(resolver, 350));
  }
  throw new Error(`O servidor não respondeu em ${ENDERECO_LOGIN} dentro do prazo.`);
}

function iniciarServidor(variaveis) {
  const pastaServidor = app.isPackaged
    ? path.join(process.resourcesPath, "standalone")
    : path.join(app.getAppPath(), ".next", "standalone");
  const caminhoServidor = path.join(pastaServidor, "server.js");
  if (!fs.existsSync(caminhoServidor)) throw new Error(`Servidor Next.js não encontrado: ${caminhoServidor}`);

  erroServidor = null;
  processoServidor = spawn(process.execPath, [caminhoServidor], {
    cwd: pastaServidor,
    windowsHide: true,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      ...variaveis,
      ELECTRON_RUN_AS_NODE: "1",
      HOSTNAME: "0.0.0.0",
      NODE_ENV: "production",
      PORT: String(PORTA),
    },
  });

  processoServidor.stdout.on("data", dados => console.log("[Servidor PDV]", dados.toString().trim()));
  processoServidor.stderr.on("data", dados => console.error("[Servidor PDV]", dados.toString().trim()));
  processoServidor.once("error", tratarFalhaServidor);
  processoServidor.once("exit", (codigo, sinal) => {
    if (encerramentoIniciado) return;
    processoServidor = null;
    tratarFalhaServidor(new Error(`Servidor Next.js encerrou (código ${codigo}, sinal ${sinal || "nenhum"}).`));
  });
}

function tratarFalhaServidor(erro) {
  if (erroServidor) return;
  erroServidor = erro;
  if (janelaPrincipal && !janelaPrincipal.isDestroyed() && !encerramentoIniciado) {
    dialog.showErrorBox("Servidor do PDV encerrado", String(erro));
    app.quit();
  }
}

function encerrarServidor() {
  if (!processoServidor) return Promise.resolve();
  const processo = processoServidor;
  if (!processo.pid) {
    processoServidor = null;
    return Promise.resolve();
  }

  if (process.platform === "win32") {
    return new Promise((resolver, rejeitar) => {
      execFile("taskkill.exe", ["/PID", String(processo.pid), "/T", "/F"], erro => {
        if (erro && processo.exitCode === null) {
          rejeitar(new Error(`Não foi possível encerrar a árvore do servidor: ${erro.message}`));
          return;
        }
        processoServidor = null;
        resolver();
      });
    });
  }

  return new Promise((resolver, rejeitar) => {
    processo.once("exit", () => {
      processoServidor = null;
      resolver();
    });
    try {
      process.kill(-processo.pid, "SIGTERM");
    } catch (erro) {
      if (erro.code === "ESRCH") {
        processoServidor = null;
        resolver();
      } else {
        rejeitar(erro);
      }
    }
  });
}

function criarJanela() {
  janelaPrincipal = new BrowserWindow({
    title: "PDV Restaurante do Chef",
    fullscreen: true,
    autoHideMenuBar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  janelaPrincipal.loadURL(ENDERECO_LOGIN).catch(tratarFalhaServidor);
  janelaPrincipal.on("closed", () => { janelaPrincipal = null; });
}

app.setName("PDV Restaurante do Chef");
// Conserva a configuração das instalações que usavam o nome anterior.
const pastaConfiguracaoAnterior = path.join(app.getPath("appData"), "PDV Restaurante Bessa");
if (!fs.existsSync(path.join(app.getPath("userData"), ".env")) && fs.existsSync(path.join(pastaConfiguracaoAnterior, ".env"))) {
  app.setPath("userData", pastaConfiguracaoAnterior);
}
app.whenReady().then(async () => {
  try {
    const variaveis = await verificarAntesDeAbrir({ app, BrowserWindow, dialog, shell, carregarConfiguracao: carregarVariaveisAmbiente });
    if (!variaveis) { app.quit(); return; }
    await verificarPortaLivre();
    iniciarServidor(variaveis);
    await aguardarServidorPronto();
    criarJanela();
    inicializando = false;
  } catch (erro) {
    if (processoServidor) {
      try {
        await encerrarServidor();
      } catch (erroEncerramento) {
        dialog.showErrorBox("Erro ao encerrar o servidor", String(erroEncerramento));
      }
    }
    dialog.showErrorBox("Erro ao iniciar o PDV", String(erro));
    app.quit();
  }
});

app.on("before-quit", evento => {
  if (!processoServidor) return;
  evento.preventDefault();
  if (encerramentoIniciado) return;
  encerramentoIniciado = true;
  encerrarServidor().then(() => {
    encerramentoIniciado = false;
    app.quit();
  }).catch(erro => {
    encerramentoIniciado = false;
    dialog.showErrorBox("Não foi possível encerrar o servidor do PDV", String(erro));
  });
});

app.on("window-all-closed", () => { if (!inicializando) app.quit(); });
