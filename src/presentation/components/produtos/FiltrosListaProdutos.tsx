"use client";

import { Search } from "lucide-react";

export function FiltrosListaProdutos({ busca, aoBuscar, categorias, categoriaFiltro, aoFiltrarCategoria }: {
  busca: string;
  aoBuscar: (valor: string) => void;
  categorias: Array<{ id: number; nome: string }>;
  categoriaFiltro: number | null;
  aoFiltrarCategoria: (id: number | null) => void;
}) {
  return (
    <div className="space-y-2 py-1">
      <label className="flex min-h-10 items-center gap-2 rounded border bg-white px-2.5 text-slate-500">
        <Search size={16} aria-hidden="true" />
        <input value={busca} onChange={(evento) => aoBuscar(evento.target.value)}
          placeholder="Buscar item por nome" aria-label="Buscar item por nome"
          className="min-w-0 flex-1 bg-transparent text-xs outline-none" />
      </label>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar itens por categoria">
        <button type="button" aria-pressed={categoriaFiltro === null} onClick={() => aoFiltrarCategoria(null)}
          className={`rounded px-2.5 py-1 text-[11px] font-bold ${categoriaFiltro === null ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>
          Todas
        </button>
        {categorias.map((categoria) => (
          <button key={categoria.id} type="button" aria-pressed={categoriaFiltro === categoria.id}
            onClick={() => aoFiltrarCategoria(categoria.id)}
            className={`rounded px-2.5 py-1 text-[11px] font-bold ${categoriaFiltro === categoria.id ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"}`}>
            {categoria.nome}
          </button>
        ))}
      </div>
    </div>
  );
}
