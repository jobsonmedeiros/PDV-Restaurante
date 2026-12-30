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
    <div className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-slate-500 ${
      grande ? "h-40 w-full p-2" : "h-16 w-16 p-1"
    }`}>
      {url && !falhou
        ? <img src={url} alt={nome} className="h-full w-full object-contain" onError={() => setFalhou(true)} />
        : <Package size={grande ? 34 : 24} aria-label={`Sem foto para ${nome}`} />}
    </div>
  );
}