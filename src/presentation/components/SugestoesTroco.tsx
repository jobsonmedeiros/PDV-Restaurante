"use client";
import { useMemo } from "react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { SugestoesTroco as CalculadoraSugestoes } from "@/domain/services/SugestoesTroco";

interface Propriedades {
  trocoCentavos: number;
  bloqueado: boolean;
  aoPreencher: (valor: string) => void;
}
export function SugestoesTroco({ trocoCentavos, bloqueado, aoPreencher }: Propriedades) {
  const { composicao, centavosSemMoedaComum, troca } = useMemo(
    () => CalculadoraSugestoes.calcular(trocoCentavos), [trocoCentavos],
  );
  if (trocoCentavos <= 0) return null;
  return <div className="sugestoes-troco">
    <p><strong>Separar:</strong> {composicao.map(parcela =>
      parcela.quantidade + " × " + CalculadoraFinanceira.formatarMoedaBRL(parcela.valorCentavos)
    ).join(" + ") || "moedas de 1 centavo"}</p>
    {centavosSemMoedaComum > 0 && <p className="aviso-centavos">{CalculadoraFinanceira.formatarMoedaBRL(centavosSemMoedaComum)} exigem moedas de 1 centavo. Não arredonde automaticamente.</p>}
    {troca && <button type="button" disabled={bloqueado} title="Preenche o campo; registre Recebi somente quando o cliente entregar o dinheiro."
      onClick={() => aoPreencher(CalculadoraFinanceira.formatarMoedaBRL(troca.valorExtraCentavos).replace(/^R\$\s*/, ""))}>
      Mais {CalculadoraFinanceira.formatarMoedaBRL(troca.valorExtraCentavos)} → troco: {CalculadoraFinanceira.formatarMoedaBRL(troca.trocoCentavos)}
    </button>}
    <small>Clique na sugestão para preencher o valor. Depois de receber o dinheiro extra do cliente, clique em <strong>Recebi</strong>.</small>
  </div>;
}
