import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
import { db } from "../src/prisma/db";
import { pinSeguro } from "../src/domain/services/PoliticaPin";
const endereco = process.env.PDV_TESTE_URL || "http://127.0.0.1:3101";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(endereco)) throw new Error("Use somente o servidor local de teste.");
const manifesto = JSON.parse(await readFile(new URL("../.next/server/server-reference-manifest.json", import.meta.url), "utf8"));
async function chamar(nome: string, argumentos: unknown[], cookie = "", origem = endereco) {
  const entrada = Object.entries(manifesto.node).find(([, valor]) => (valor as { exportedName: string }).exportedName === nome);
  assert.ok(entrada, "Ação ausente: " + nome);
  const metadados = entrada[1] as { workers: Record<string, unknown> };
  const pagina = Object.keys(metadados.workers)[0].replace(/^app/, "").replace(/\/page$/, "");
  const resposta = await fetch(endereco + pagina, { method: "POST", headers: { "Next-Action": entrada[0], "Content-Type": "text/plain", Origin: origem, Cookie: cookie }, body: JSON.stringify(argumentos) });
  const corpo = await resposta.text();
  const linha = corpo.split("\n").find(linha => linha.startsWith("1:"));
  return { resposta, corpo, resultado: linha && !linha.startsWith("1:E") ? JSON.parse(linha.slice(2)) : null };
}
let usuarioId: number | undefined;
let gerenteId: number | undefined;
let categoriaTesteId: number | undefined;
let produtoTesteId: number | undefined;
let turnoTesteId: number | undefined;
try {
  const pagina = await fetch(endereco + "/login"); assert.equal(pagina.status, 200);
  assert.equal((await fetch(endereco + "/api/seed")).status, 410);
  assert.equal((await chamar("obterSessaoAtualAction", [])).resultado, null);
  const cookieFalso = "pdv_restaurante_sessao=" + encodeURIComponent(JSON.stringify({ id: 1, perfil: "GERENTE", nome: "forjado" }));
  assert.equal((await chamar("obterSessaoAtualAction", [], cookieFalso)).resultado, null);
  assert.equal((await chamar("finalizarVendaPdvAction", [{ chaveOperacao: randomUUID(), modoOperacao: "COMANDA_PAPEL", numeroComandaPapel: "teste", numeroMesa: null, itens: [{ produtoId: 1, quantidade: 1, precoUnitarioCentavos: 1 }], pagamentosEletronicos: [], movimentacoesNotas: [] }], cookieFalso)).resultado?.sucesso, false);
  let pin = ""; do { pin = String(randomInt(100000, 1000000)); } while (!pinSeguro(pin));
  const usuario = await db.orm.public.Usuario.create({ nome: "TESTE HTTP " + randomUUID(), perfil: "CAIXA", pinHash: await bcrypt.hash(pin, 10), ativo: true });
  usuarioId = usuario.id;
  const incorreto = await chamar("autenticarOperadorAction", [pin, true, 2147483647]); assert.equal(incorreto.resultado?.sucesso, false);
  const login = await chamar("autenticarOperadorAction", [pin, true, usuario.id]); assert.equal(login.resultado?.sucesso, true);
  assert.equal(login.resultado.operador.id, usuario.id); assert.equal(login.corpo.includes("pinHash"), false);
  const cabecalho = login.resposta.headers.get("set-cookie") || "";
  assert.match(cabecalho, /HttpOnly/i); assert.match(cabecalho, /SameSite=strict/i);
  const cookie = cabecalho.split(";")[0]; assert.match(cookie, /^pdv_restaurante_sessao=[a-f0-9]{64}$/);
  const sessao = await chamar("obterSessaoAtualAction", [], cookie); assert.equal(sessao.resultado?.id, usuario.id);
  const proibido = await chamar("salvarOperadorAction", [{ nome: "Intruso", perfil: "GERENTE", ativo: true, novoPin: pin, pinGerente: pin }], cookie);
  assert.equal(proibido.resultado?.sucesso, false);
  // Regressão: pendência de turno anterior exige PIN; uma venda paga permanece protegida.
  let pinGerente = ""; do { pinGerente = String(randomInt(100000, 1000000)); } while (!pinSeguro(pinGerente) || pinGerente === pin);
  const gerente = await db.orm.public.Usuario.create({ nome: "TESTE GERENTE " + randomUUID(), perfil: "GERENTE", pinHash: await bcrypt.hash(pinGerente, 10), ativo: true });
  gerenteId = gerente.id;
  const categoria = await db.orm.public.CategoriaProduto.create({ nome: "TESTE HTTP " + randomUUID(), ativa: true });
  categoriaTesteId = categoria.id;
  const produto = await db.orm.public.Produto.create({ nome: "TESTE HTTP", categoriaId: categoria.id, precoCentavos: 700, ativo: true, disponivel: true });
  produtoTesteId = produto.id;
  const turno = await db.orm.public.TurnoCaixa.create({ operadorId: usuario.id, saldoInicialCentavos: 0, saldoFinalCentavos: 0, status: "FECHADO", fechadoEm: new Date() });
  turnoTesteId = turno.id;
  const pendencia = await db.orm.public.Comanda.create({ codigoDiario: "TESTE-HTTP-" + randomUUID(), turnoId: turno.id, criadoPorId: usuario.id, nomeResponsavel: "TESTE HTTP", valorTotalCentavos: 700, status: "ABERTA" });
  const item = await db.orm.public.ItemComanda.create({ comandaId: pendencia.id, produtoId: produto.id, nomeHistorico: produto.nome, quantidade: 1, precoUnitarioCentavos: 700, subtotalCentavos: 700, autorId: usuario.id, autorNome: usuario.nome });
  assert.equal((await chamar("cancelarItemComandaAction", [item.id], cookie)).resultado?.exigePinGerente, true);
  assert.equal((await db.orm.public.ItemComanda.where({ id: item.id }).first())?.cancelado, false);
  assert.equal((await chamar("cancelarItemComandaAction", [item.id, pinGerente], cookie)).resultado?.sucesso, true);
  assert.equal((await db.orm.public.Comanda.where({ id: pendencia.id }).first())?.valorTotalCentavos, 0);
  assert.equal((await db.orm.public.ItemComanda.where({ id: item.id }).first())?.cancelado, true);
  const evento = await db.orm.public.LogAuditoria.where({ usuarioId: usuario.id, acao: "CANCELAMENTO_ITEM" }).orderBy(l => l.id.desc()).first();
  assert.equal(JSON.parse(evento!.detalhes).gerenteId, gerente.id);
  assert.equal(JSON.parse(evento!.detalhes).turnoOriginalId, turno.id);
  assert.equal((await chamar("cancelarComandaVaziaAction", [pendencia.id, pinGerente], cookie)).resultado?.sucesso, true);
  assert.equal((await db.orm.public.Comanda.where({ id: pendencia.id }).first())?.status, "CANCELADA");
  const paga = await db.orm.public.Comanda.create({ codigoDiario: "TESTE-HTTP-" + randomUUID(), turnoId: turno.id, criadoPorId: usuario.id, nomeResponsavel: "TESTE HTTP PAGA", valorTotalCentavos: 700, status: "FECHADA", fechadaEm: new Date() });
  const itemPago = await db.orm.public.ItemComanda.create({ comandaId: paga.id, produtoId: produto.id, nomeHistorico: produto.nome, quantidade: 1, precoUnitarioCentavos: 700, subtotalCentavos: 700, autorId: usuario.id, autorNome: usuario.nome });
  await db.orm.public.Pagamento.create({ comandaId: paga.id, turnoId: turno.id, forma: "PIX", valorCentavos: 700, confirmadoManualmente: true });
  assert.equal((await chamar("cancelarItemComandaAction", [itemPago.id, pinGerente], cookie)).resultado?.sucesso, false);
  assert.equal((await db.orm.public.ItemComanda.where({ id: itemPago.id }).first())?.cancelado, false);
  assert.equal((await db.orm.public.Pagamento.where({ comandaId: paga.id }).all()).length, 1);
  console.log("HTTP: cancelamento de turno anterior com PIN, encerramento sem consumo, auditoria e proteção de venda paga verificados.");
  const origemInvalida = await chamar("obterSessaoAtualAction", [], cookie, "https://origem-invalida.example"); assert.notEqual(origemInvalida.resposta.status, 200);
  await chamar("encerrarSessaoAction", [], cookie);
  assert.equal((await chamar("obterSessaoAtualAction", [], cookie)).resultado, null);
  console.log("HTTP: login, seleção de operador, sessão opaca, cookie forjado, permissões, origem e logout verificados.");
} finally {
  if (usuarioId !== undefined) {
    const comandas = await db.orm.public.Comanda.where({ criadoPorId: usuarioId }).all();
    if (comandas.length) {
      const ids = comandas.map(c => c.id);
      await db.orm.public.Pagamento.where(p => p.comandaId.in(ids)).deleteAll();
      await db.orm.public.ItemComanda.where(i => i.comandaId.in(ids)).deleteAll();
      await db.orm.public.Comanda.where(c => c.id.in(ids)).deleteAll();
    }
    if (turnoTesteId !== undefined) await db.orm.public.TurnoCaixa.where({ id: turnoTesteId }).delete();
    if (produtoTesteId !== undefined) await db.orm.public.Produto.where({ id: produtoTesteId }).delete();
    if (categoriaTesteId !== undefined) await db.orm.public.CategoriaProduto.where({ id: categoriaTesteId }).delete();
    const idsUsuarios = [usuarioId, gerenteId].filter((id): id is number => id !== undefined);
    await db.orm.public.LogAuditoria.where(l => l.usuarioId.in(idsUsuarios)).deleteAll();
    await db.orm.public.SessaoAcesso.where({ usuarioId }).deleteAll();
    await db.orm.public.Usuario.where({ id: usuarioId }).delete();
  }
  if (gerenteId !== undefined) await db.orm.public.Usuario.where({ id: gerenteId }).delete();
  await db.close();
}
