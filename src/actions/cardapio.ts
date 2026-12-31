"use server";

import { db } from "@/prisma/db";

export interface CategoriaCardapio {
  id: number;
  nome: string;
  ordem: number;
}

export interface ProdutoCardapio {
  id: number;
  nome: string;
  categoriaId: number;
  precoCentavos: number;
  imagemUrl: string | null;
}

export interface TaxaBairroCardapio {
  id: string;
  bairro: string;
  valorCentavos: number;
}

export interface DadosCardapioPublico {
  categorias: CategoriaCardapio[];
  produtos: ProdutoCardapio[];
  taxas: TaxaBairroCardapio[];
}

export async function obterCardapioPublicoAction(): Promise<DadosCardapioPublico> {
  const [categoriasRaw, produtosRaw, taxasRaw] = await Promise.all([
    db.orm.public.CategoriaProduto.where({ ativa: true }).orderBy((c) => c.ordem.asc()).all(),
    db.orm.public.Produto.where({ ativo: true, disponivel: true }).all(),
    db.orm.public.TaxaEntregaPorBairro.where({ ativa: true }).orderBy((t) => t.bairro.asc()).all(),
  ]);

  const categoriasAtivasIds = new Set(categoriasRaw.map((c) => c.id));

  const produtos = produtosRaw
    .filter((p) => categoriasAtivasIds.has(p.categoriaId))
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      categoriaId: p.categoriaId,
      precoCentavos: p.precoCentavos,
      imagemUrl: p.imagemUrl ?? null,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return {
    categorias: categoriasRaw.map((c) => ({
      id: c.id,
      nome: c.nome,
      ordem: c.ordem,
    })),
    produtos,
    taxas: taxasRaw.map((t) => ({
      id: t.id,
      bairro: t.bairro,
      valorCentavos: t.valorCentavos,
    })),
  };
}
