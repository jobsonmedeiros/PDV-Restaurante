export function FiltrosCategoriaEstoque({ categorias, selecionada, aoSelecionar }: {
  categorias: Array<readonly [number, string]>;
  selecionada: number | null;
  aoSelecionar: (id: number | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
      <button type="button" aria-pressed={selecionada === null} onClick={() => aoSelecionar(null)}
        className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${selecionada === null ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-800"}`}>
        Todas
      </button>
      {categorias.map(([id, nome]) => (
        <button key={id} type="button" aria-pressed={selecionada === id} onClick={() => aoSelecionar(id)}
          className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${selecionada === id ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-800"}`}>
          {nome}
        </button>
      ))}
    </div>
  );
}
