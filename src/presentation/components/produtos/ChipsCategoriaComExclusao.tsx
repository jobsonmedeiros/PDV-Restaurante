"use client";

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
  return (
    <div className="flex flex-wrap gap-1">
      {categorias.map((categoria) => {
        const ativa = selecionada === categoria.id;
        const corAtiva = tema === "escuro" ? "bg-slate-900 text-white" : "bg-emerald-600 text-white";
        return (
          <div key={categoria.id}
            className={`inline-flex items-center gap-1 rounded px-2 ${ativa ? corAtiva : "bg-slate-100 text-slate-700"}`}>
            <button type="button" onClick={() => aoSelecionar(categoria.id)}
              className="py-1 text-xs font-bold">
              {categoria.nome}
            </button>
            <button type="button" title={`Excluir categoria ${categoria.nome}`}
              aria-label={`Excluir categoria ${categoria.nome}`}
              onClick={() => aoExcluir(categoria.id)}
              className="grid h-6 w-6 place-items-center rounded text-sm leading-none text-slate-500 hover:bg-red-100 hover:text-red-800">
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
