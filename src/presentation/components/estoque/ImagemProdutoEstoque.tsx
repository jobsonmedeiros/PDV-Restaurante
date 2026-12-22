"use client";

import { useEffect, useState } from "react";
import { Package } from "lucide-react";

export function ImagemProdutoEstoque({ url, nome, grande = false }: {
  url: string | null;
  nome: string;
  grande?: boolean;
}) {
  const [falhou, setFalhou] = useState(false);
  useEffect(() => setFalhou(false), [url]);
  return (
    <div className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-500 ${
      grande ? "h-28 w-full" : "h-16 w-16"
    }`}>
      {url && !falhou
        ? <img src={url} alt={nome} className="h-full w-full object-cover" onError={() => setFalhou(true)} />
        : <Package size={grande ? 34 : 24} aria-label={`Sem foto para ${nome}`} />}
    </div>
  );
}
