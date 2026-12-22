import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AjustarEstoqueUseCase } from "@/application/use-cases/AjustarEstoqueUseCase";
import { AtualizarConfiguracaoEstoqueProdutoUseCase } from "@/application/use-cases/AtualizarConfiguracaoEstoqueProdutoUseCase";
import { RegistrarEntradaEstoqueUseCase } from "@/application/use-cases/RegistrarEntradaEstoqueUseCase";
import { db } from "@/prisma/db";
import { RepositorioEstoque } from "./RepositorioEstoque";

test("PostgreSQL: entradas e ajustes mantêm saldo e movimentações atômicos", async () => {
  const marcadorRollback = new Error("rollback esperado do teste");
  try {
    await db.transaction(async transacao => {
      const usuario = await transacao.orm.public.Usuario.create({
        nome: "TESTE " + randomUUID(),
        perfil: "CAIXA",
        pinHash: "hash-fixture-inutilizavel",
        ativo: true,
      });
      const categoria = await transacao.orm.public.CategoriaProduto.create({
        nome: "TESTE " + randomUUID(),
        ativa: true,
      });
      const produto = await transacao.orm.public.Produto.create({
        nome: "Produto de teste",
        categoriaId: categoria.id,
        precoCentavos: 100,
        ativo: true,
        disponivel: true,
      });
      const repositorio = new RepositorioEstoque(
        async () => ({ id: usuario.id, nome: usuario.nome, perfil: "CAIXA" }),
        executar => transacao.transaction(executar),
      );
      const entrada = new RegistrarEntradaEstoqueUseCase(repositorio);
      const ajuste = new AjustarEstoqueUseCase(repositorio);

      await entrada.executar({
        itens: [
          { produtoId: produto.id, quantidade: 2 },
          { produtoId: produto.id, quantidade: 3 },
        ],
        observacao: "Recebimento de teste",
      });
      assert.equal((await transacao.orm.public.Produto.where({ id: produto.id }).first())?.estoqueAtual, 5);
      let movimentacoes = await transacao.orm.public.MovimentacaoEstoque
        .where({ produtoId: produto.id, tipo: "ENTRADA" }).all();
      assert.deepEqual(movimentacoes.map(item => item.quantidade).sort(), [2, 3]);
      assert.ok(movimentacoes.every(item => !item.sincronizado));

      await assert.rejects(() => entrada.executar({
        itens: [
          { produtoId: produto.id, quantidade: 4 },
          { produtoId: 2147483647, quantidade: 1 },
        ],
      }), /Produto não encontrado/);
      assert.equal((await transacao.orm.public.Produto.where({ id: produto.id }).first())?.estoqueAtual, 5);
      movimentacoes = await transacao.orm.public.MovimentacaoEstoque
        .where({ produtoId: produto.id, tipo: "ENTRADA" }).all();
      assert.equal(movimentacoes.length, 2);

      await ajuste.executar({ produtoId: produto.id, quantidade: -7, observacao: "Contagem de teste" });
      assert.equal((await transacao.orm.public.Produto.where({ id: produto.id }).first())?.estoqueAtual, -2);
      const registroAjuste = await transacao.orm.public.MovimentacaoEstoque
        .where({ produtoId: produto.id, tipo: "AJUSTE" }).first();
      assert.equal(registroAjuste?.quantidade, 7);
      assert.equal(registroAjuste?.observacao, "Contagem de teste");

      await new AtualizarConfiguracaoEstoqueProdutoUseCase(repositorio).executar({
        produtoId: produto.id,
        controlarEstoque: true,
        estoqueMinimo: 3,
        descricaoEmbalagem: "Caixa",
        imagemUrl: "/produto.jpg",
      });
      const produtoAtualizado = await transacao.orm.public.Produto.where({ id: produto.id }).first();
      assert.equal(produtoAtualizado?.controlarEstoque, true);
      assert.equal(produtoAtualizado?.estoqueMinimo, 3);
      assert.equal(produtoAtualizado?.descricaoEmbalagem, "Caixa");
      assert.equal(produtoAtualizado?.imagemUrl, "/produto.jpg");
      throw marcadorRollback;
    });
  } catch (erro) {
    if (erro !== marcadorRollback) throw erro;
  }
});

import { after } from "node:test";
after(async () => { await db.close(); });
