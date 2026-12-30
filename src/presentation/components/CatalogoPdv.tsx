"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  UtensilsCrossed,
  Candy,
  CupSoda,
  CakeSlice,
  Beef,
  Beer,
  Snowflake,
  ShoppingBag,
  Package,
  X,
} from "lucide-react";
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
  if (/cervej|chop/i.test(nome)) return Beer;
  if (/picol|sorvet|gelad/i.test(nome)) return Snowflake;
  if (/embalag|marmit|quentin/i.test(nome)) return ShoppingBag;
  if (/carne|prote/i.test(nome)) return Beef;
  if (/bebida|suco|refrig/i.test(nome)) return CupSoda;
  if (/sobremesa|doce/i.test(nome)) return CakeSlice;
  if (/refei|almo/i.test(nome)) return UtensilsCrossed;
  if (/bombon/i.test(nome)) return Candy;
  return Package;
}

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function CatalogoPdv({
  categorias,
  produtos,
  bloquearCatalogo,
  aoSelecionarItem,
}: CatalogoPdvProps) {
  const [categoriaAbertaId, setCategoriaAbertaId] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [imagensComErro, setImagensComErro] = useState<Record<number, boolean>>({});
  const containerRef = useRef<HTMLElement>(null);

  const buscaAtiva = busca.trim().length > 0;
  const menuAberto = buscaAtiva || categoriaAbertaId !== null;

  const produtosVisiveis = useMemo(() => {
    const consulta = normalizar(busca.trim());
    return produtos
      .filter((produto) => {
      if (consulta) return normalizar(produto.nome).includes(consulta);
      return categoriaAbertaId !== null && produto.categoriaId === categoriaAbertaId;
      })
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base", numeric: true }));
  }, [produtos, categoriaAbertaId, busca]);

  const categoriaAbertaNome = useMemo(() => {
    if (buscaAtiva) return `Resultados para "${busca.trim()}"`;
    return categorias.find((c) => c.id === categoriaAbertaId)?.nome ?? "";
  }, [busca, buscaAtiva, categorias, categoriaAbertaId]);

  useEffect(() => {
    function aoClicarFora(evento: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(evento.target as Node)) {
        setCategoriaAbertaId(null);
      }
    }
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        setCategoriaAbertaId(null);
        setBusca("");
      }
    }
    document.addEventListener("mousedown", aoClicarFora);
    document.addEventListener("keydown", aoPressionarTecla);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      document.removeEventListener("keydown", aoPressionarTecla);
    };
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative z-30 w-full rounded-2xl border border-[#e3dbcb] bg-[#fbf8f2] px-3 py-2 shadow-sm"
      aria-label="Cardápio por categorias"
      onMouseLeave={() => {
        if (!buscaAtiva) setCategoriaAbertaId(null);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <nav className="flex flex-1 flex-wrap items-center gap-1.5" aria-label="Categorias do cardápio">
          {categorias.map((categoria) => {
            const Icone = iconeCategoria(categoria.nome);
            const ativa = !buscaAtiva && categoriaAbertaId === categoria.id;
            return (
              <button
                type="button"
                key={categoria.id}
                aria-expanded={ativa}
                onPointerEnter={(evento) => {
                  if (evento.pointerType === "mouse") {
                    setBusca("");
                    setCategoriaAbertaId(categoria.id);
                  }
                }}
                onClick={() => {
                  setBusca("");
                  setCategoriaAbertaId((atual) => (atual === categoria.id ? null : categoria.id));
                }}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  ativa
                    ? "bg-[#7f5f24] text-white shadow-sm"
                    : "bg-white text-[#3d3529] border border-[#e3dbcb] hover:bg-[#f2ebdc]"
                }`}
              >
                <Icone size={15} strokeWidth={1.9} aria-hidden="true" />
                <span>{categoria.nome}</span>
              </button>
            );
          })}
        </nav>

        <label className="relative flex w-full sm:w-56 items-center">
          <Search size={16} className="pointer-events-none absolute left-3 text-[#8a7f6d]" aria-hidden="true" />
          <input
            aria-label="Buscar produto no cardápio"
            placeholder="Buscar produto"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            style={{ paddingLeft: "2.25rem", paddingRight: "2rem" }}
            className="w-full rounded-xl border border-[#e3dbcb] bg-white py-2 text-xs font-medium text-[#2c261d] placeholder:text-[#9a8f7c] focus:border-[#7f5f24] focus:outline-none"
          />
          {busca && (
            <button
              type="button"
              title="Limpar busca"
              aria-label="Limpar busca"
              onClick={() => setBusca("")}
              className="absolute right-2 rounded p-0.5 text-[#8a7f6d] hover:bg-[#f2ebdc] hover:text-[#2c261d] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </label>
      </div>

      {menuAberto && (
        <div className="absolute left-0 right-0 top-full z-40 pt-1.5">
          <div className="rounded-2xl border border-[#d8ceb8] bg-[#fffdf9] p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between border-b border-[#efe7d8] pb-2">
              <strong className="text-xs font-extrabold uppercase tracking-wide text-[#5a4a2e]">
                {categoriaAbertaNome} ({produtosVisiveis.length})
              </strong>
              <button
                type="button"
                onClick={() => {
                  setCategoriaAbertaId(null);
                  setBusca("");
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#6e6352] hover:bg-[#f2ebdc] cursor-pointer"
              >
                <X size={13} />
                Fechar
              </button>
            </div>

            {produtosVisiveis.length > 0 ? (
              <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {produtosVisiveis.map((produto) => {
                  const temImagemValida = Boolean(produto.imagemUrl && !imagensComErro[produto.id]);
                  const categoriaNome =
                    categorias.find((c) => c.id === produto.categoriaId)?.nome ?? "";
                  const IconeProduto = iconeCategoria(categoriaNome);
                  return (
                    <button
                      type="button"
                      key={produto.id}
                      aria-label={`Adicionar ${produto.nome} à comanda`}
                      title={produto.nome}
                      disabled={bloquearCatalogo}
                      onClick={() => aoSelecionarItem(produto)}
                      className="group flex items-center gap-2.5 rounded-xl border border-[#e6decb] bg-white p-2 text-left transition hover:border-[#7f5f24] hover:bg-[#faf4e8] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      {temImagemValida ? (
                        <img
                          src={produto.imagemUrl!}
                          alt={produto.nome}
                          loading="lazy"
                          onError={() =>
                            setImagensComErro((atual) => ({ ...atual, [produto.id]: true }))
                          }
                          className="h-12 w-12 shrink-0 rounded-lg border border-[#ede5d4] bg-[#f8f4ec] object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#f4ede0] text-[#7f5f24]"
                        >
                          <IconeProduto size={18} strokeWidth={1.8} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#2b2419]">{produto.nome}</p>
                        <p className="text-xs font-extrabold text-[#7f5f24]">
                          {CalculadoraFinanceira.formatarMoedaBRL(produto.precoCentavos)}
                        </p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f4ede0] text-[#7f5f24] transition group-hover:bg-[#7f5f24] group-hover:text-white"
                      >
                        <Plus size={15} />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="py-4 text-center text-xs font-medium text-[#8a7f6d]">
                Nenhum produto encontrado.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}