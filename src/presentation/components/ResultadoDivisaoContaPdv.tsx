import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";

interface Propriedades {
  valorCentavos: number;
  pessoas: number;
  cotaBase: number;
  restoCentavos: number;
  qtdMaior: number;
  qtdMenor: number;
}

export function ResultadoDivisaoContaPdv({
  valorCentavos,
  pessoas,
  cotaBase,
  restoCentavos,
  qtdMaior,
  qtdMenor,
}: Propriedades) {
  return (
    <div style={{ padding: "10px", borderRadius: "9px", background: "#f4f6f9", border: "1px solid #cbd5e1",
      display: "grid", gap: "5px" }}>
      {valorCentavos <= 0 ? (
        <span style={{ fontSize: "12px", color: "#6b6454" }}>Informe um valor acima de R$ 0,00.</span>
      ) : restoCentavos === 0 ? (
        <div style={{ fontSize: "13px", color: "#171a1d" }}>
          <strong>{pessoas} pessoas</strong> pagam{" "}
          <strong style={{ color: "#1f6338", fontSize: "15px" }}>
            {CalculadoraFinanceira.formatarMoedaBRL(cotaBase)}
          </strong>
        </div>
      ) : (
        <>
          <div style={{ fontSize: "13px", color: "#171a1d" }}>
            <strong>{qtdMenor} {qtdMenor === 1 ? "pessoa paga" : "pessoas pagam"}</strong>{" "}
            <strong style={{ color: "#1f6338", fontSize: "14px" }}>
              {CalculadoraFinanceira.formatarMoedaBRL(cotaBase)}
            </strong>
          </div>
          <div style={{ fontSize: "13px", color: "#171a1d" }}>
            <strong>{qtdMaior} {qtdMaior === 1 ? "pessoa paga" : "pessoas pagam"}</strong>{" "}
            <strong style={{ color: "#806020", fontSize: "14px" }}>
              {CalculadoraFinanceira.formatarMoedaBRL(cotaBase + 1)}
            </strong>
          </div>
        </>
      )}
      {valorCentavos > 0 && (
        <span style={{ fontSize: "11px", color: "#4f6d54", fontWeight: 700, borderTop: "1px dashed #cbd5e1",
          paddingTop: "5px" }}>
          Total exato: {CalculadoraFinanceira.formatarMoedaBRL(valorCentavos)} (0 centavo faltando)
        </span>
      )}
    </div>
  );
}
