import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/prisma/db";
import { RepositorioVendas } from "./RepositorioVendas";
import { RegistrarVendaUseCase, type DadosVenda } from "@/application/use-cases/RegistrarVendaUseCase";
import { gerarCodigoDiario } from "./comandas";
import { transacaoOperacional } from "./transacao";

// Todos os dados de teste ficam na transação externa e são revertidos no final.
test("PostgreSQL: preço oficial, repetição segura, histórico, pendências e rollback", async () => {
  const marcadorRollback = new Error("rollback esperado do teste");
  try {
    await db.transaction(async transacao => {
      await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).forNoKeyUpdate().first();
      await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({ modoOperacao: "COMANDA_PAPEL" });
      await transacao.orm.public.TurnoCaixa.where(t => t.status.in(["ABERTO", "BLOQUEADO"])).updateAll({ status: "BLOQUEADO" });
      const usuario = await transacao.orm.public.Usuario.create({ nome: "TESTE " + randomUUID(), perfil: "CAIXA", pinHash: "hash-fixture-inutilizavel", ativo: true });
      const turno = await transacao.orm.public.TurnoCaixa.create({ operadorId: usuario.id, saldoInicialCentavos: 10000, status: "ABERTO" });
      const categoria = await transacao.orm.public.CategoriaProduto.create({ nome: "TESTE " + randomUUID(), ativa: true });
      const produto = await transacao.orm.public.Produto.create({ nome: "Almoço de teste", categoriaId: categoria.id, precoCentavos: 2300, ativo: true, disponivel: true });
      const repositorio = new RepositorioVendas(async () => ({ id: usuario.id, nome: usuario.nome, perfil: "CAIXA" }), executar => transacao.transaction(executar));
      const caso = new RegistrarVendaUseCase(repositorio);
      const dados: DadosVenda = { chaveOperacao: randomUUID(), modoOperacao: "COMANDA_PAPEL", numeroComandaPapel: "TESTE", numeroMesa: null,
        itens: [{ produtoId: produto.id, quantidade: 1, precoUnitarioCentavos: 2300 }],
        pagamentosEletronicos: [{ id: "pix", forma: "PIX", valorCentavos: 2300 }], movimentacoesNotas: [] };
      const antes = await transacao.orm.public.Comanda.where({ criadoPorId: usuario.id }).all();
      await assert.rejects(() => caso.executar({ ...dados, itens: [{ ...dados.itens[0], precoUnitarioCentavos: 1 }] }), /Preço alterado/);
      await assert.rejects(() => caso.executar({ ...dados, numeroComandaPapel: "" }), /Comanda de Papel/);
      await assert.rejects(() => caso.executar({ ...dados, numeroMesa: 99999 }), /Mesa/);
      await assert.rejects(() => caso.executar({ ...dados, pagamentosEletronicos: [] }), /incompleto/);
      assert.equal((await transacao.orm.public.Comanda.where({ criadoPorId: usuario.id }).all()).length, antes.length);
      await transacao.orm.public.Produto.where({ id: produto.id }).update({ controlarEstoque: true, estoqueAtual: 0 });
      const primeira = await caso.executar(dados);
      const repetida = await caso.executar(dados);
      assert.equal(primeira.comandaId, repetida.comandaId);
      assert.equal((await transacao.orm.public.Produto.where({ id: produto.id }).first())?.estoqueAtual, -1);
      const saidas = await transacao.orm.public.MovimentacaoEstoque
        .where({ produtoId: produto.id, tipo: "SAIDA_VENDA" }).all();
      assert.equal(saidas.length, 1);
      assert.equal(saidas[0].quantidade, 1);
      assert.equal(saidas[0].sincronizado, false);
      assert.match(primeira.codigoDiario, /^S\d{6}-\d{4}$/);
      assert.equal((await transacao.orm.public.Pagamento.where({ comandaId: primeira.comandaId }).all()).length, 1);
      await assert.rejects(() => caso.executar({ ...dados, numeroComandaPapel: "OUTRA" }), /já foi utilizada/);
      const segunda = await caso.executar({ ...dados, chaveOperacao: randomUUID() });
      assert.notEqual(segunda.codigoDiario, primeira.codigoDiario);
      assert.equal(Number(segunda.codigoDiario.slice(-4)), Number(primeira.codigoDiario.slice(-4)) + 1);
      const dadosBalcao: DadosVenda = { ...dados, chaveOperacao: randomUUID(), vendaBalcao: true, numeroComandaPapel: undefined, numeroMesa: null };
      const balcao = await caso.executar(dadosBalcao);
      const balcaoRepetido = await caso.executar(dadosBalcao);
      assert.equal(balcao.comandaId, balcaoRepetido.comandaId);
      assert.notEqual(balcao.codigoDiario, primeira.codigoDiario);
      assert.match(balcao.codigoDiario, /^A\d{6}-\d{4}$/);
      const balcaoSeguinte = await caso.executar({ ...dadosBalcao, chaveOperacao: randomUUID() });
      assert.equal(Number(balcaoSeguinte.codigoDiario.slice(-4)), Number(balcao.codigoDiario.slice(-4)) + 1);
      const registroBalcao = await transacao.orm.public.Comanda.where({ id: balcao.comandaId }).first();
      assert.equal(registroBalcao?.numeroComandaPapel, null);
      assert.equal(registroBalcao?.mesaId, null);
      assert.equal(registroBalcao?.nomeResponsavel, "Venda de balcão");
      assert.equal(registroBalcao?.status, "FECHADA");
      assert.throws(() => caso.executar({ ...dadosBalcao, numeroMesa: 1 }), /sem mesa/);
      assert.throws(() => caso.executar({ ...dadosBalcao, numeroComandaPapel: "123" }), /sem mesa/);
      assert.throws(() => caso.executar({ ...dadosBalcao, modoOperacao: "PEDIDOS_SALAO" }), /avulsa/);
      await transacao.orm.public.Produto.where({ id: produto.id }).update({ precoCentavos: 3000 });
      assert.equal((await transacao.orm.public.ItemComanda.where({ comandaId: primeira.comandaId }).first())?.precoUnitarioCentavos, 2300);
      const salao = await transacao.orm.public.Comanda.create({ codigoDiario: await gerarCodigoDiario(transacao, "S"), turnoId: turno.id,
        criadoPorId: usuario.id, nomeResponsavel: "Responsável teste", status: "ABERTA", valorTotalCentavos: 2300 });
      const item = await transacao.orm.public.ItemComanda.create({ comandaId: salao.id, produtoId: produto.id, nomeHistorico: "Preço histórico", quantidade: 1,
        precoUnitarioCentavos: 2300, subtotalCentavos: 2300, autorId: usuario.id, autorNome: usuario.nome });
      await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({ modoOperacao: "PEDIDOS_SALAO" });
      const vendaSalao: DadosVenda = { ...dados, chaveOperacao: randomUUID(), modoOperacao: "PEDIDOS_SALAO", comandaSalaoId: salao.id, versaoComanda: 0 };
      await assert.rejects(() => caso.executar(vendaSalao), /pendentes/);
      await transacao.orm.public.ItemComanda.where({ id: item.id }).update({ entregue: true, quantidadeEntregue: 1 });
      await assert.rejects(() => caso.executar({ ...vendaSalao, versaoComanda: 7 }), /comanda mudou/);
      const final = await caso.executar(vendaSalao);
      assert.equal(final.comandaId, salao.id);
      assert.match(final.codigoDiario, /^S\d{6}-\d{4}$/);
      await assert.rejects(() => caso.executar({ ...vendaSalao, chaveOperacao: randomUUID() }), /encerrada/);
      // Falha depois de inserir a comanda precisa reverter todos os registros da operação.
      await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({ modoOperacao: "COMANDA_PAPEL" });
      const repositorioComFalha = new RepositorioVendas(async () => ({ id: usuario.id, nome: usuario.nome, perfil: "CAIXA" }), executar => transacao.transaction(async interna => {
        await executar(interna); throw new Error("falha simulada após gravação");
      }));
      const chaveFalha = randomUUID();
      await assert.rejects(() => new RegistrarVendaUseCase(repositorioComFalha).executar({ ...dados, chaveOperacao: chaveFalha, itens: [{ ...dados.itens[0], precoUnitarioCentavos: 3000 }], pagamentosEletronicos: [{ ...dados.pagamentosEletronicos[0], valorCentavos: 3000 }] }), /falha simulada/);
      assert.equal(await transacao.orm.public.Comanda.where({ chaveOperacao: chaveFalha }).first(), null);
      throw marcadorRollback;
    });
  } catch (erro) { if (erro !== marcadorRollback) throw erro; }
});

test("PostgreSQL: transações concorrentes aguardam o bloqueio operacional", async () => {
  let liberar!: () => void, iniciou!: () => void;
  const barreira = new Promise<void>(resolver => { liberar = resolver; });
  const pronta = new Promise<void>(resolver => { iniciou = resolver; });
  const ordem: string[] = [];
  const primeira = transacaoOperacional(async () => { ordem.push("primeira entrou"); iniciou(); await barreira; ordem.push("primeira saiu"); });
  await pronta;
  const segunda = transacaoOperacional(async () => { ordem.push("segunda entrou"); });
  await new Promise(resolver => setTimeout(resolver, 100));
  assert.deepEqual(ordem, ["primeira entrou"]); liberar();
  await Promise.all([primeira, segunda]);
  assert.deepEqual(ordem, ["primeira entrou", "primeira saiu", "segunda entrou"]);
});

// O pool não mantém o processo de teste aberto.
import { after } from "node:test";
after(async () => { await db.close(); });
