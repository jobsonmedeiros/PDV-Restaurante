"use client";
import { StatusSincronizacao } from "./StatusSincronizacao";

interface Propriedades {
  operador: string;
  modoSalao: boolean;
  totalMesas: number;
  aoAlterarModo: () => void;
  aoSalvarMesas: (total: number) => void;
}

export function CabecalhoPdv({ operador }: Propriedades) {
  return (
    <header className="cabecalho-pagina">
      <div>
        <span className="sobretitulo">OPERAÇÃO DO RESTAURANTE</span>
        <h1>Frente de caixa</h1>
        <p>Olá, {operador}. Vamos cuidar do próximo pedido?</p>
      </div>
      <div className="acoes-cabecalho">
        <span className="operador-pdv" title={operador}>Operador: {operador}</span>
        <StatusSincronizacao compacto />
      </div>
    </header>
  );
}