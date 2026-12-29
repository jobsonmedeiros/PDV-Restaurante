"use client";

import { useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";
import { PainelDivisaoContaPdv } from "./PainelDivisaoContaPdv";

interface Propriedades {
  saldoRestanteCentavos: number;
  totalContaCentavos: number;
}

function parseValorCentavos(texto: string): number {
  const limpo = texto.replace(/[^\d.,]/g, "").replace(",", ".");
  const num = Number(limpo);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function DivisaoContaPdv({ saldoRestanteCentavos, totalContaCentavos }: Propriedades) {
  const [aberta, setAberta] = useState(false);
  const [pessoas, setPessoas] = useState(2);
  const [valorManual, setValorManual] = useState<string | null>(null);
  const elemento = useRef<HTMLDivElement>(null);
  const totalAnterior = useRef(totalContaCentavos);

  useEffect(() => {
    if (totalAnterior.current > 0 && totalContaCentavos === 0) {
      setPessoas(2);
      setValorManual(null);
      setAberta(false);
    }
    totalAnterior.current = totalContaCentavos;
  }, [totalContaCentavos]);

  useEffect(() => {
    if (!aberta) return;
    function aoClicarFora(evento: MouseEvent) {
      if (elemento.current && !elemento.current.contains(evento.target as Node)) setAberta(false);
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAberta(false);
    }
    document.addEventListener("mousedown", aoClicarFora);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberta]);

  const baseAutomaticaCentavos = saldoRestanteCentavos > 0 ? saldoRestanteCentavos : totalContaCentavos;
  const usandoSaldoRestante = valorManual === null && saldoRestanteCentavos > 0 && saldoRestanteCentavos < totalContaCentavos;
  const valorDividirCentavos = valorManual !== null ? parseValorCentavos(valorManual) : baseAutomaticaCentavos;
  const valorExibido = valorManual !== null
    ? valorManual
    : baseAutomaticaCentavos > 0 ? (baseAutomaticaCentavos / 100).toFixed(2).replace(".", ",") : "";
  const cotaBase = Math.floor(valorDividirCentavos / pessoas);
  const restoCentavos = valorDividirCentavos % pessoas;
  const qtdMaior = restoCentavos;
  const qtdMenor = pessoas - restoCentavos;

  return (
    <div ref={elemento} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setAberta((atual) => !atual)}
        aria-expanded={aberta}
        title="Dividir a conta entre pessoas"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          minHeight: "26px",
          padding: "3px 9px",
          borderRadius: "7px",
          border: "1px solid rgba(255,255,255,0.32)",
          background: aberta ? "#fff" : "rgba(255,255,255,0.16)",
          color: aberta ? "#171a1d" : "#fff",
          fontSize: "12px",
          fontWeight: 700,
        }}
      >
        <Users size={14} />
        <span>Dividir</span>
      </button>
      <PainelDivisaoContaPdv
        aberta={aberta}
        usandoSaldoRestante={usandoSaldoRestante}
        valorManual={valorManual}
        baseAutomaticaCentavos={baseAutomaticaCentavos}
        valorExibido={valorExibido}
        pessoas={pessoas}
        valorDividirCentavos={valorDividirCentavos}
        cotaBase={cotaBase}
        restoCentavos={restoCentavos}
        qtdMaior={qtdMaior}
        qtdMenor={qtdMenor}
        aoFechar={() => setAberta(false)}
        aoAlterarValor={setValorManual}
        aoLimparValorManual={() => setValorManual(null)}
        aoDiminuirPessoas={() => setPessoas((n) => Math.max(2, n - 1))}
        aoAumentarPessoas={() => setPessoas((n) => Math.min(20, n + 1))}
      />
    </div>
  );
}
