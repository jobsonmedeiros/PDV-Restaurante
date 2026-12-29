"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";

interface Propriedades {
  finalizando: boolean;
  finalizacaoIncerta: boolean;
  quantidadeItens: number;
  trocoCentavos: number;
  saldoRestanteCentavos: number;
  podeLimparEletronicos: boolean;
  aoLimparConferencia: () => void;
  aoFinalizar: () => void;
}

export function BarraFinalizacaoPdv({
  finalizando,
  finalizacaoIncerta,
  quantidadeItens,
  trocoCentavos,
  saldoRestanteCentavos,
  podeLimparEletronicos,
  aoLimparConferencia,
  aoFinalizar,
}: Propriedades) {
  return (
    <>
      {podeLimparEletronicos && (
        <button
          disabled={finalizando || finalizacaoIncerta}
          className="limpar-pagamentos"
          onClick={aoLimparConferencia}
        >
          <RotateCcw size={15} />Limpar confirmações
        </button>
      )}
      <div className="barra-finalizacao">
        {finalizacaoIncerta && (
          <p className="aviso-pendente" role="status">
            Existe uma confirmação pendente. Verifique o fechamento antes de iniciar outra conta.
          </p>
        )}
        <div className="restante-pagamento">
          <span>
            {trocoCentavos > 0
              ? "Troco a entregar"
              : saldoRestanteCentavos > 0
                ? "Falta pagar"
                : "Pagamento conferido"}
          </span>
          <strong className={saldoRestanteCentavos > 0 || trocoCentavos > 0 ? "valor-pendente" : "valor-quitado"}>
            {CalculadoraFinanceira.formatarMoedaBRL(
              trocoCentavos > 0 ? trocoCentavos : saldoRestanteCentavos,
            )}
          </strong>
        </div>
        <button
          disabled={finalizando || (!finalizacaoIncerta && quantidadeItens === 0)}
          className="botao-finalizar"
          onClick={aoFinalizar}
        >
          <span>{finalizando ? "Gravando venda…" : finalizacaoIncerta ? "Verificar fechamento" : "Confirmar venda"}</span>
          <ArrowRight size={20} />
        </button>
      </div>
    </>
  );
}
