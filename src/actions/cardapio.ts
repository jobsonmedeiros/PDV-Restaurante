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

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function podeSairNoCardapio(nomeProduto: string, nomeCategoria: string): boolean {
  const prod = normalizar(nomeProduto);
  const cat = normalizar(nomeCategoria);

  // Esconde categorias apenas internas/salao
  if (cat.includes("embalagem") || cat.includes("embalagens")) return false;
  if (cat.includes("copo de suco")) return false;

  // Esconde itens que nao saem na entrega/retirada
  if (prod.includes("jarra")) return false;
  if (prod.includes("copo")) return false;
  if (prod.includes("embalagem")) return false;
  if (prod.startsWith("almoco")) return false;
  if (/\bks\b/.test(prod) || prod.includes("vidro")) return false;

  return true;
}

export async function obterCardapioPublicoAction(): Promise<DadosCardapioPublico> {
  const [categoriasRaw, produtosRaw, taxasRaw] = await Promise.all([
    db.orm.public.CategoriaProduto.where({ ativa: true }).orderBy((c) => c.ordem.asc()).all(),
    db.orm.public.Produto.where({ ativo: true, disponivel: true }).all(),
    db.orm.public.TaxaEntregaPorBairro.where({ ativa: true }).orderBy((t) => t.bairro.asc()).all(),
  ]);

  const mapaCategorias = new Map(categoriasRaw.map((c) => [c.id, c.nome]));

  const produtos = produtosRaw
    .filter((p) => {
      const nomeCat = mapaCategorias.get(p.categoriaId);
      if (!nomeCat) return false;
      return podeSairNoCardapio(p.nome, nomeCat);
    })
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      categoriaId: p.categoriaId,
      precoCentavos: p.precoCentavos,
      imagemUrl: p.imagemUrl ?? null,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const idsComProduto = new Set(produtos.map((p) => p.categoriaId));

  return {
    categorias: categoriasRaw
      .filter((c) => idsComProduto.has(c.id))
      .map((c) => ({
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
