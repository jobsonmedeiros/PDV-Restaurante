"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  UtensilsCrossed,
  Candy,
  CupSoda,
  CakeSlice,
  Beef,
  Package,
  X,
  ChevronRight,
  ShoppingBag,
} from "lucide-react";
import { PaginacaoCompacta } from "./PaginacaoCompacta";
import { usePaginacaoPorEspaco } from "@/presentation/hooks/usePaginacaoPorEspaco";
import { Produto } from "@/domain/entities/Produto";
import type { Categoria } from "@/presentation/hooks/usePdvController";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";

interface CatalogoPdvProps {
  categorias: Categoria[];
  produtos: Produto[];
  quantidadeItens: number;
  totalContaCentavos: number;
  alvoComanda: string;
  bloquearCatalogo: boolean;
  aoSelecionarItem: (produto: Produto) => void;
}

function iconeCategoria(nome: string) {
  if (/carne/i.test(nome)) return Beef;
  if (/bebida|suco/i.test(nome)) return CupSoda;
  if (/sobremesa|doce/i.test(nome)) return CakeSlice;
  if (/refei|almo/i.test(nome)) return UtensilsCrossed;
  if (/bombon/i.test(nome)) return Candy;
  return Package;
}

export function CatalogoPdv({
  categorias,
  produtos,
  quantidadeItens,
  totalContaCentavos,
  alvoComanda,
  bloquearCatalogo,
  aoSelecionarItem,
}: CatalogoPdvProps) {
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const categoriaAtivaId = categoriaId ?? (busca.trim() ? null : categorias[0]?.id ?? null);

  const produtosVisiveis = useMemo(() => {
    const consulta = busca
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    return produtos.filter((produto) => {
      const nome = produto.nome
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return (
        (categoriaAtivaId === null || produto.categoriaId === categoriaAtivaId) &&
        nome.includes(consulta)
      );
    });
  }, [produtos, categoriaAtivaId, busca]);

  const elementoProdutos = useRef<HTMLDivElement>(null);
  const paginacao = usePaginacaoPorEspaco(elementoProdutos, produtosVisiveis.length, 68, true);
  const reiniciarPagina = paginacao.reiniciar;
  const selecionarCategoria = useCallback((id: number) => {
    setCategoriaId(id); setBusca(""); reiniciarPagina();
  }, [reiniciarPagina]);

  return (
    <section className="catalogo-pdv" aria-labelledby="titulo-cardapio">
      <div className="topo-catalogo">
        <h2 id="titulo-cardapio">Cardápio</h2>
        <label className="campo-busca">
          <Search size={20} aria-hidden="true" />
          <input
            aria-label="Buscar produto no cardápio"
            placeholder="Buscar produto"
            value={busca}
            onChange={(evento) => { setBusca(evento.target.value); setCategoriaId(null); reiniciarPagina(); }}
          />
          {busca && (
            <button
              type="button"
              title="Limpar busca"
              aria-label="Limpar busca"
              onClick={() => setBusca("")}
            >
              <X size={18} />
            </button>
          )}
        </label>
        <span className="contador-discreto">{produtos.length} produtos</span>
      </div>

      <a className="resumo-lancamento" href="#resumo-comanda" aria-live="polite">
        <span className="icone-resumo-lancamento">
          <ShoppingBag size={19} />
        </span>
        <span className="texto-resumo-lancamento">
          <strong>
            {quantidadeItens} {quantidadeItens === 1 ? "item lançado" : "itens lançados"}
          </strong>
          <small>{alvoComanda}</small>
        </span>
        <strong className="total-resumo-lancamento">
          {CalculadoraFinanceira.formatarMoedaBRL(totalContaCentavos)}
        </strong>
        <ChevronRight size={18} aria-hidden="true" />
      </a>

      <div className="layout-catalogo">
        <nav className="lista-categorias" aria-label="Categorias do cardápio">
          {categorias.map((categoria) => {
            const Icone = iconeCategoria(categoria.nome);
            const ativa = categoriaAtivaId === categoria.id;
            return (
              <button
                type="button"
                key={categoria.id}
                className={ativa ? "selecionada" : ""}
                aria-pressed={ativa}
                onPointerEnter={evento => { if (evento.pointerType === "mouse") selecionarCategoria(categoria.id); }}
                onFocus={() => selecionarCategoria(categoria.id)}
                onClick={() => selecionarCategoria(categoria.id)}
              >
                <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 32, height: 32, flex: "0 0 32px", borderRadius: 10, background: ativa ? "#ffffff24" : "#fff", boxShadow: `inset 0 0 0 1px ${ativa ? "#ffffff35" : "#d7e2d0"}` }}>
                  <Icone size={22} strokeWidth={1.7} style={{ width: 22, height: 22 }} />
                </span>
                <span>{categoria.nome}</span>
              </button>
            );
          })}
        </nav>

        <div className="conteudo-produtos">
          <div className="grade-produtos" ref={elementoProdutos}>
            {produtosVisiveis.slice(paginacao.inicio, paginacao.fim).map((produto) => (
              <button
                type="button"
                className="cartao-produto"
                key={produto.id}
                aria-label={`Adicionar ${produto.nome} à comanda`}
                title={produto.nome}
                disabled={bloquearCatalogo}
                onClick={() => aoSelecionarItem(produto)}
              >
                <strong>{produto.nome}</strong>
                <span className="produto-preco">
                  {CalculadoraFinanceira.formatarMoedaBRL(produto.precoCentavos)}
                </span>
                <span className="adicionar-produto" aria-hidden="true">
                  <Plus size={17} />
                </span>
              </button>
            ))}
          </div>

          <PaginacaoCompacta {...paginacao} nome="produtos" />

          {!produtosVisiveis.length && (
            <div className="estado-vazio produtos-vazios">
              <Search size={28} />
              <strong>Nenhum produto encontrado</strong>
              <p>Altere a busca ou escolha outra categoria.</p>
              <button
                type="button"
                className="botao-suave"
                onClick={() => {
                  setBusca("");
                  setCategoriaId(null);
                }}
              >
                Mostrar todos
              </button>
            </div>
          )}
        </div>
      </div>

    </section>
  );
}
