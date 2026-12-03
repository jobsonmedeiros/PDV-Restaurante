"use client";

import React, { useState } from "react";
import { Produto } from "@/domain/entities/Produto";
import { Categoria } from "@/presentation/hooks/usePdvController";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";

interface CatalogoPdvProps {
  categorias: Categoria[];
  produtos: Produto[];
  modoSalaoAtivo: boolean;
  aoAdicionarCategoria: (nome: string) => void;
  aoAdicionarProduto: (nome: string, categoriaId: number, precoTexto: string) => void;
  aoSelecionarItem: (produto: Produto) => void;
}

export function CatalogoPdv({
  categorias,
  produtos,
  modoSalaoAtivo,
  aoAdicionarCategoria,
  aoAdicionarProduto,
  aoSelecionarItem,
}: CatalogoPdvProps) {
  const [categoriaId, setCategoriaId] = useState<number>(1);
  const [novaCatNome, setNovaCatNome] = useState("");
  const [novoProdNome, setNovoProdNome] = useState("");
  const [novoProdPreco, setNovoProdPreco] = useState("");

  return (
    <div
      className={`${
        modoSalaoAtivo ? "lg:col-span-5" : "lg:col-span-7"
      } bg-white rounded-xl shadow p-3 flex flex-col gap-3`}
    >
      <div className="flex flex-wrap gap-1.5 border-b pb-2">
        {categorias.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategoriaId(cat.id)}
            className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              categoriaId === cat.id ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {cat.nome}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5">
        <input
          type="text"
          placeholder="Nova categoria (ex: Bomboniere)"
          value={novaCatNome}
          onChange={(e) => setNovaCatNome(e.target.value)}
          className="flex-1 border rounded px-2.5 py-1.5 text-xs"
        />
        <button
          onClick={() => {
            aoAdicionarCategoria(novaCatNome);
            setNovaCatNome("");
          }}
          className="bg-slate-700 text-white px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
        >
          + Categoria
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto max-h-80">
        {produtos
          .filter((p) => p.categoriaId === categoriaId)
          .map((prod) => (
            <button
              key={prod.id}
              onClick={() => aoSelecionarItem(prod)}
              className="border rounded-xl p-3 text-left hover:border-amber-500 bg-slate-50 cursor-pointer"
            >
              <p className="font-bold text-sm text-slate-800">{prod.nome}</p>
              <p className="text-amber-700 font-extrabold text-base mt-2">
                {CalculadoraFinanceira.formatarMoedaBRL(prod.precoCentavos)}
              </p>
            </button>
          ))}
      </div>

      <div className="border-t pt-2 mt-auto flex gap-1.5">
        <input
          type="text"
          placeholder="Novo item (ex: Bombom)"
          value={novoProdNome}
          onChange={(e) => setNovoProdNome(e.target.value)}
          className="flex-1 border rounded px-2.5 py-1.5 text-xs"
        />
        <input
          type="text"
          placeholder="Valor (ex: 2,50)"
          value={novoProdPreco}
          onChange={(e) => setNovoProdPreco(e.target.value)}
          className="w-28 border rounded px-2.5 py-1.5 text-xs"
        />
        <button
          onClick={() => {
            aoAdicionarProduto(novoProdNome, categoriaId, novoProdPreco);
            setNovoProdNome("");
            setNovoProdPreco("");
          }}
          className="bg-emerald-600 text-white px-3 py-1.5 rounded text-xs font-bold cursor-pointer"
        >
          + Item
        </button>
      </div>
    </div>
  );
}
