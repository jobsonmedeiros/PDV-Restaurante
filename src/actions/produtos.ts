"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction } from "@/actions/autenticacao";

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
  const categorias = await db.orm.public.CategoriaProduto.where({ ativa: true }).all();
  const produtos = await db.orm.public.Produto.where({ ativo: true }).all();
  const mapaCat = new Map(categorias.map((c) => [c.id, c.nome]));

  return {
    categorias: categorias.map((c) => ({ id: c.id, nome: c.nome })),
    produtos: produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      categoriaId: p.categoriaId,
      categoriaNome: mapaCat.get(p.categoriaId) || "Sem categoria",
      codigoRapido: p.codigoRapido,
      precoCentavos: p.precoCentavos,
      disponivel: p.disponivel,
      ativo: p.ativo,
    })),
  };
}

export async function salvarNovoProdutoAction(dados: {
  nome: string;
  categoriaId: number;
  codigoRapido?: string;
  precoCentavos: number;
}): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Apenas CAIXA ou GERENTE podem cadastrar produtos." };
  }

  if (!dados.nome.trim() || dados.precoCentavos <= 0) {
    return { sucesso: false, erro: "Informe nome e preço válido maior que zero." };
  }

  const codigo = dados.codigoRapido?.trim().toUpperCase() || null;
  if (codigo) {
    const duplicado = await db.orm.public.Produto.where({ codigoRapido: codigo }).first();
    if (duplicado) {
      return { sucesso: false, erro: `O código rápido "${codigo}" já está em uso.` };
    }
  }

  await db.orm.public.Produto.create({
    nome: dados.nome.trim(),
    categoriaId: dados.categoriaId,
    codigoRapido: codigo,
    precoCentavos: dados.precoCentavos,
    disponivel: true,
    ativo: true,
  });

  return { sucesso: true };
}
export async function editarProdutoAction(dados: {
  id: number;
  nome: string;
  categoriaId: number;
  precoCentavos: number;
  disponivel: boolean;
}): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Sem permissão para editar produtos." };
  }

  if (!dados.nome.trim() || dados.precoCentavos <= 0) {
    return { sucesso: false, erro: "Nome e preço válido são obrigatórios." };
  }

  await db.orm.public.Produto.where({ id: dados.id }).update({
    nome: dados.nome.trim(),
    categoriaId: dados.categoriaId,
    precoCentavos: dados.precoCentavos,
    disponivel: dados.disponivel,
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: sessao.id,
    acao: "EDICAO_PRODUTO",
    detalhes: `Produto #${dados.id} (${dados.nome.trim()}) atualizado para ${dados.precoCentavos} centavos.`,
  });

  return { sucesso: true };
}

export async function excluirProdutoAction(
  produtoId: number
): Promise<{ sucesso: boolean; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Sem permissão para excluir produtos." };
  }

  await db.orm.public.Produto.where({ id: produtoId }).update({
    ativo: false,
    disponivel: false,
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: sessao.id,
    acao: "EXCLUSAO_PRODUTO",
    detalhes: `Produto #${produtoId} desativado/removido do catálogo.`,
  });

  return { sucesso: true };
}
