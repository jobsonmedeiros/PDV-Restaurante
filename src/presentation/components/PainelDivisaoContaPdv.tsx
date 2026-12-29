import { Minus, Plus, X } from "lucide-react";
import { ResultadoDivisaoContaPdv } from "./ResultadoDivisaoContaPdv";

interface Propriedades {
  aberta: boolean;
  usandoSaldoRestante: boolean;
  valorManual: string | null;
  baseAutomaticaCentavos: number;
  valorExibido: string;
  pessoas: number;
  valorDividirCentavos: number;
  cotaBase: number;
  restoCentavos: number;
  qtdMaior: number;
  qtdMenor: number;
  aoFechar: () => void;
  aoAlterarValor: (valor: string) => void;
  aoLimparValorManual: () => void;
  aoDiminuirPessoas: () => void;
  aoAumentarPessoas: () => void;
}

const estiloControles = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
} as const;

const estiloBotaoContagem = {
  display: "grid",
  placeItems: "center",
  width: "30px",
  height: "30px",
  minHeight: "30px",
  padding: 0,
  borderRadius: "8px",
  border: "1px solid #d5ccb7",
  background: "#f5f2ea",
  color: "#171a1d",
} as const;

export function PainelDivisaoContaPdv(props: Propriedades) {
  if (!props.aberta) return null;
  return (
    <div
      role="dialog"
      aria-label="Calculadora para dividir a conta"
      style={{
        position: "absolute",
        top: "calc(100% + 8px)",
        right: 0,
        zIndex: 60,
        width: "268px",
        padding: "12px",
        borderRadius: "12px",
        background: "#fff",
        color: "#171a1d",
        border: "1px solid #d5ccb7",
        boxShadow: "0 14px 34px rgba(0,0,0,0.22)",
      }}
    >
      <div style={{ ...estiloControles, marginBottom: "10px" }}>
        <strong style={{ fontSize: "13px", color: "#171a1d" }}>Dividir conta</strong>
        <button type="button" onClick={props.aoFechar} aria-label="Fechar calculadora"
          style={{ display: "grid", placeItems: "center", width: "24px", height: "24px", minHeight: "24px",
            padding: 0, border: 0, borderRadius: "6px", background: "#f2efe7", color: "#5b5852" }}>
          <X size={14} />
        </button>
      </div>
      <div style={{ ...estiloControles, marginBottom: "4px" }}>
        <label style={{ fontSize: "11px", fontWeight: 700, color: "#6b6454" }}>
          Valor (R$) {props.usandoSaldoRestante ? "— falta pagar" : ""}
        </label>
        {props.valorManual !== null && props.baseAutomaticaCentavos > 0 && (
          <button type="button" onClick={props.aoLimparValorManual}
            style={{ minHeight: "20px", padding: 0, border: 0, background: "transparent", color: "#2563eb",
              fontSize: "11px", fontWeight: 700, textDecoration: "underline" }}>
            Usar valor atual
          </button>
        )}
      </div>
      <input type="text" inputMode="decimal" placeholder="0,00" value={props.valorExibido}
        onChange={(evento) => props.aoAlterarValor(evento.target.value)}
        style={{ width: "100%", minHeight: "34px", padding: "6px 9px", borderRadius: "8px",
          border: "1px solid #d5ccb7", fontSize: "15px", fontWeight: 700, color: "#171a1d",
          marginBottom: "10px", fontVariantNumeric: "tabular-nums" }} />
      <div style={{ ...estiloControles, marginBottom: "10px" }}>
        <span style={{ fontSize: "12px", fontWeight: 700, color: "#5b5852" }}>Pessoas</span>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <button type="button" onClick={props.aoDiminuirPessoas} aria-label="Diminuir pessoas"
            style={estiloBotaoContagem}><Minus size={14} /></button>
          <strong style={{ minWidth: "24px", textAlign: "center", fontSize: "16px", fontVariantNumeric: "tabular-nums" }}>
            {props.pessoas}
          </strong>
          <button type="button" onClick={props.aoAumentarPessoas} aria-label="Aumentar pessoas"
            style={estiloBotaoContagem}><Plus size={14} /></button>
        </div>
      </div>
      <ResultadoDivisaoContaPdv valorCentavos={props.valorDividirCentavos} pessoas={props.pessoas}
        cotaBase={props.cotaBase} restoCentavos={props.restoCentavos} qtdMaior={props.qtdMaior}
        qtdMenor={props.qtdMenor} />
    </div>
  );
}
