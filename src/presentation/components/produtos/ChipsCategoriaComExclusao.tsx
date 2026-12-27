"use client";

import { useState } from "react";

interface CategoriaCatalogo {
  id: number;
  nome: string;
}

export function ChipsCategoriaComExclusao({ categorias, selecionada, aoSelecionar, aoExcluir, tema = "verde" }: {
  categorias: CategoriaCatalogo[];
  selecionada: number;
  aoSelecionar: (id: number) => void;
  aoExcluir: (id: number) => void;
  tema?: "verde" | "escuro";
}) {
  const [modoExcluir, setModoExcluir] = useState(false);
  const [confirmarId, setConfirmarId] = useState<number | null>(null);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {categorias.map((categoria) => {
          const ativa = selecionada === categoria.id;
          const corAtiva = tema === "escuro" ? "bg-slate-900 text-white" : "bg-emerald-600 text-white";
          const confirmando = confirmarId === categoria.id;
          return (
            <div key={categoria.id}
              className={`inline-flex items-center gap-1 rounded px-2.5 ${ativa ? corAtiva : "bg-slate-100 text-slate-700"}`}>
              <button type="button" onClick={() => { setConfirmarId(null); aoSelecionar(categoria.id); }}
                className="py-1 text-xs font-bold cursor-pointer">
                {categoria.nome}
              </button>
              {modoExcluir && (
                confirmando ? (
                  <button type="button" title={`Confirmar exclusão de ${categoria.nome}`}
                    aria-label={`Confirmar exclusão de ${categoria.nome}`}
                    onClick={() => { setConfirmarId(null); aoExcluir(categoria.id); }}
                    className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer">
                    Apagar?
                  </button>
                ) : (
                  <button type="button" title={`Excluir categoria ${categoria.nome}`}
                    aria-label={`Excluir categoria ${categoria.nome}`}
                    onClick={() => setConfirmarId(categoria.id)}
                    className={`grid h-5 w-5 place-items-center rounded text-sm leading-none cursor-pointer ${
                      ativa ? "text-white/80 hover:bg-red-500 hover:text-white" : "text-slate-500 hover:bg-red-100 hover:text-red-800"
                    }`}>
                    ×
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>
      {categorias.length > 0 && (
        <button
          type="button"
          onClick={() => { setModoExcluir((atual) => !atual); setConfirmarId(null); }}
          className="text-[11px] font-semibold text-slate-500 underline hover:text-red-700 cursor-pointer"
        >
          {modoExcluir ? "Concluir" : "Excluir categoria"}
        </button>
      )}
    </div>
  );
}