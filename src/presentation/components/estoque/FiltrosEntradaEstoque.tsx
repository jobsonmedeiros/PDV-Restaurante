"use client";

import { Search } from "lucide-react";
import { FiltrosCategoriaEstoque } from "./FiltrosCategoriaEstoque";

export function FiltrosEntradaEstoque({ busca, aoBuscar, categorias, categoriaId, aoSelecionar }: {
  busca: string;
  aoBuscar: (valor: string) => void;
  categorias: Array<readonly [number, string]>;
  categoriaId: number | null;
  aoSelecionar: (id: number | null) => void;
}) {
  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-slate-500">
        <Search size={18} aria-hidden="true" />
        <input value={busca} onChange={(evento) => aoBuscar(evento.target.value)}
          placeholder="Buscar produto" aria-label="Buscar produto para entrada"
          className="w-full bg-transparent text-slate-900 outline-none" />
      </label>
      <FiltrosCategoriaEstoque categorias={categorias} selecionada={categoriaId} aoSelecionar={aoSelecionar} />
    </div>
  );
}
