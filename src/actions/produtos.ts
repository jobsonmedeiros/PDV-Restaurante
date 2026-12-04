"use server";
import { db } from "@/prisma/db";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { registrarEventoComanda } from "@/infrastructure/database/comandas";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";
export interface ProdutoGestao {
  id: number;
  nome: string;
  categoriaId: number;
  categoriaNome: string;
  codigoRapido: string | null;
  precoCentavos: number;
  disponivel: boolean;
  ativo: boolean;
}


export async function listarCardapioGestaoAction() {
  await exigirSessao(["CAIXA", "GERENTE"]);
  const categorias = await db.orm.public.CategoriaProduto.where({ ativa: true }).all();
  const produtos = await db.orm.public.Produto.where({ ativo: true }).all();
  return { categorias: categorias.map(c => ({ id: c.id, nome: c.nome })), produtos: produtos.map(p => ({ ...p,
    categoriaNome: categorias.find(c => c.id === p.categoriaId)?.nome ?? "Sem categoria" })) };
}
export async function criarCategoriaCatalogoAction(nome: string) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); const nomeValido = validarTexto(nome, "nome da categoria", 80);
    return transacaoOperacional(async transacao => {
      const existente = await transacao.orm.public.CategoriaProduto.where({ nome: nomeValido }).first();
      if (existente) {
        if (!existente.ativa) await transacao.orm.public.CategoriaProduto.where({ id: existente.id }).update({ ativa: true });
        return { sucesso: true as const, categoria: { id: existente.id, nome: existente.nome } };
      }
      const categoria = await transacao.orm.public.CategoriaProduto.create({ nome: nomeValido, ativa: true, ordem: 99 });
      await registrarEventoComanda(transacao, operador.id, "CRIACAO_CATEGORIA", { categoriaId: categoria.id, nome: nomeValido });
      return { sucesso: true as const, categoria: { id: categoria.id, nome: categoria.nome } };
    });
  });
}
export async function salvarNovoProdutoAction(dados: { nome: string; categoriaId: number; codigoRapido?: string; precoCentavos: number }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]);
    const nome = validarTexto(dados.nome, "nome do produto", 120);
    validarInteiro(dados.categoriaId, "Categoria"); validarInteiro(dados.precoCentavos, "Preço");
    const codigo = dados.codigoRapido?.trim() || null;
    if (codigo && !/^\d{1,12}$/.test(codigo)) throw new ErroRegra("Código rápido deve ter até 12 dígitos numéricos.");
    return transacaoOperacional(async transacao => {
      if (!await transacao.orm.public.CategoriaProduto.where({ id: dados.categoriaId, ativa: true }).first()) throw new ErroRegra("Categoria inválida.");
      if (codigo && await transacao.orm.public.Produto.where({ codigoRapido: codigo }).first()) throw new ErroRegra("Código rápido já utilizado.");
      const produto = await transacao.orm.public.Produto.create({ nome, categoriaId: dados.categoriaId, codigoRapido: codigo,
        precoCentavos: dados.precoCentavos, ativo: true, disponivel: true });
      await registrarEventoComanda(transacao, operador.id, "CRIACAO_PRODUTO", { produtoId: produto.id, nome, precoCentavos: produto.precoCentavos });
      return { sucesso: true as const, produto: { id: produto.id, nome, categoriaId: produto.categoriaId, precoCentavos: produto.precoCentavos } };
    });
  });
}
export async function editarProdutoAction(dados: { id: number; nome: string; categoriaId: number; precoCentavos: number; disponivel: boolean }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]);
    const nome = validarTexto(dados.nome, "nome do produto", 120);
    validarInteiro(dados.id, "Produto"); validarInteiro(dados.categoriaId, "Categoria"); validarInteiro(dados.precoCentavos, "Preço");
    if (typeof dados.disponivel !== "boolean") throw new ErroRegra("Disponibilidade inválida.");
    return transacaoOperacional(async transacao => {
      const anterior = await transacao.orm.public.Produto.where({ id: dados.id, ativo: true }).first();
      if (!anterior) throw new ErroRegra("Produto inválido.");
      if (!await transacao.orm.public.CategoriaProduto.where({ id: dados.categoriaId, ativa: true }).first()) throw new ErroRegra("Categoria inválida.");
      await transacao.orm.public.Produto.where({ id: dados.id }).update({ nome, categoriaId: dados.categoriaId, precoCentavos: dados.precoCentavos, disponivel: dados.disponivel });
      await registrarEventoComanda(transacao, operador.id, "EDICAO_PRODUTO", { produtoId: dados.id, anterior: { nome: anterior.nome, precoCentavos: anterior.precoCentavos },
        atual: { nome, precoCentavos: dados.precoCentavos, categoriaId: dados.categoriaId, disponivel: dados.disponivel } });
      return { sucesso: true as const };
    });
  });
}
export async function excluirProdutoAction(produtoId: number) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(produtoId, "Produto");
    return transacaoOperacional(async transacao => {
      const produto = await transacao.orm.public.Produto.where({ id: produtoId, ativo: true }).first();
      if (!produto) throw new ErroRegra("Produto inválido.");
      await transacao.orm.public.Produto.where({ id: produtoId }).update({ ativo: false, disponivel: false });
      await registrarEventoComanda(transacao, operador.id, "EXCLUSAO_PRODUTO", { produtoId, nome: produto.nome });
      return { sucesso: true as const };
    });
  });
}
