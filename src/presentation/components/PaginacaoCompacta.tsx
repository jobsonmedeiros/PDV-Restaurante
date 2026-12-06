"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
interface Propriedades {
  pagina: number;
  totalPaginas: number;
  anterior: () => void;
  proxima: () => void;
  nome: string;
}
export function PaginacaoCompacta({ pagina, totalPaginas, anterior, proxima, nome }: Propriedades) {
  return <nav className="paginacao-pdv" aria-label={"Páginas de " + nome}>
    <button type="button" aria-label={"Página anterior de " + nome} disabled={pagina === 0} onClick={anterior}><ChevronLeft size={15} /></button>
    <span aria-live="polite">{pagina + 1} / {totalPaginas}</span>
    <button type="button" aria-label={"Próxima página de " + nome} disabled={pagina + 1 >= totalPaginas} onClick={proxima}><ChevronRight size={15} /></button>
  </nav>;
}
