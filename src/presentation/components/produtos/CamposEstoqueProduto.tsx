"use client";

export function CamposEstoqueProduto({ controlarEstoque, aoAlterarControle, estoqueMinimo, aoAlterarEstoqueMinimo, descricaoEmbalagem, aoAlterarEmbalagem, imagemUrl, aoAlterarImagem }: {
  controlarEstoque: boolean;
  aoAlterarControle: (valor: boolean) => void;
  estoqueMinimo: string;
  aoAlterarEstoqueMinimo: (valor: string) => void;
  descricaoEmbalagem: string;
  aoAlterarEmbalagem: (valor: string) => void;
  imagemUrl: string;
  aoAlterarImagem: (valor: string) => void;
}) {
  return (
    <fieldset className="space-y-2 border-t pt-2">
      <legend className="sr-only">Configuração de estoque</legend>
      <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
        <input type="checkbox" checked={controlarEstoque}
          onChange={(evento) => aoAlterarControle(evento.target.checked)} />
        Controlar estoque
      </label>
      {controlarEstoque && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700">
            Estoque mínimo
            <input type="number" min={0} step={1} value={estoqueMinimo}
              onChange={(evento) => aoAlterarEstoqueMinimo(evento.target.value)}
              className="mt-1 w-full border rounded px-2.5 py-1.5 text-xs" />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Embalagem
            <input value={descricaoEmbalagem} maxLength={120} placeholder="Ex.: Lata 350ml"
              onChange={(evento) => aoAlterarEmbalagem(evento.target.value)}
              className="mt-1 w-full border rounded px-2.5 py-1.5 text-xs" />
          </label>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            URL da foto
            <input type="url" value={imagemUrl} maxLength={2048} placeholder="https://..."
              onChange={(evento) => aoAlterarImagem(evento.target.value)}
              className="mt-1 w-full border rounded px-2.5 py-1.5 text-xs" />
          </label>
        </div>
      )}
    </fieldset>
  );
}
