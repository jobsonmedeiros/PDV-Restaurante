"use client";
import { useCallback, useEffect, useState, type RefObject } from "react";

/** Divide uma lista pelo espaço real disponível, sem esconder itens. */
export function usePaginacaoPorEspaco(elemento: RefObject<HTMLDivElement | null>, quantidade: number, alturaLinha: number, usarColunas = false, acompanharUltima = false) {
  const [capacidade, setCapacidade] = useState(6);
  const [pagina, setPagina] = useState<number | null>(null);
  useEffect(() => {
    const lista = elemento.current;
    if (!lista) return;
    const medir = () => {
      if (!window.matchMedia("(min-width: 961px)").matches) {
        setCapacidade(Math.max(1, quantidade));
        return;
      }
      const estilo = window.getComputedStyle(lista);
      const colunas = usarColunas ? Math.max(1, estilo.gridTemplateColumns.split(" ").length) : 1;
      const intervalo = usarColunas ? parseFloat(estilo.rowGap) || 0 : 0;
      const alturaEfetiva = usarColunas ? parseFloat(estilo.gridAutoRows) || alturaLinha : alturaLinha;
      const alturaUtil = lista.clientHeight - (parseFloat(estilo.paddingTop) || 0) - (parseFloat(estilo.paddingBottom) || 0);
      const linhas = Math.max(1, Math.floor((alturaUtil + intervalo) / (alturaEfetiva + intervalo)));
      setCapacidade(linhas * colunas);
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(lista);
    window.addEventListener("resize", medir);
    return () => { observador.disconnect(); window.removeEventListener("resize", medir); };
  }, [elemento, quantidade, alturaLinha, usarColunas]);
  const totalPaginas = Math.max(1, Math.ceil(quantidade / capacidade));
  const paginaAtual = Math.min(pagina ?? (acompanharUltima ? totalPaginas - 1 : 0), totalPaginas - 1);
  const reiniciar = useCallback(() => setPagina(null), []);
  return { inicio: paginaAtual * capacidade, fim: (paginaAtual + 1) * capacidade,
    pagina: paginaAtual, totalPaginas, reiniciar,
    anterior: () => setPagina(Math.max(0, paginaAtual - 1)),
    proxima: () => setPagina(Math.min(totalPaginas - 1, paginaAtual + 1)) };
}
