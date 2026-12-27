"use client";
import { useEffect, useRef, useState } from "react";
import type React from "react";
import { ArrowRight, RotateCcw, Users, X, Minus, Plus } from "lucide-react";
import { ItensContaPdv } from "./ItensContaPdv";
import { ConferenciaCedulas } from "./ConferenciaCedulas";
import { IdentificacaoComanda } from "./IdentificacaoComanda";
import { PagamentosEletronicos } from "./PagamentosEletronicos";
import type { Comanda } from "@/domain/entities/Comanda";
import {
  CalculadoraFinanceira,
  type FormaPagamentoEletronico,
  type RegistroPagamentoEletronico,
  type MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";

interface FechamentoPdvProps {
  modoPapelAtivo: boolean;
  vendaBalcao: boolean;
  aoAlterarVendaBalcao: (balcao: boolean) => void;
  finalizando: boolean;
  finalizacaoIncerta: boolean;
  aoLimparConferencia: () => void;
  numeroComandaPapel: string;
  setNumeroComandaPapel: (valor: string) => void;
  mesaPapelSelecionada: number | null;
  setMesaPapelSelecionada: (mesa: number | null) => void;
  mesasValidas: number[];
  comandaAtiva: Comanda | undefined;
  totalContaCentavos: number;
  saldoRestanteCentavos: number;
  totalRecebidoDinheiroCentavos: number;
  totalDevolvidoDinheiroCentavos: number;
  liquidoNotasCentavos: number;
  trocoCentavos: number;
  pagamentos: RegistroPagamentoEletronico[];
  setPagamentos: React.Dispatch<React.SetStateAction<RegistroPagamentoEletronico[]>>;
  movimentacoesNotas: MovimentacaoNota[];
  aoRemoverNota: (id: string) => void;
  aoRemoverItem: (itemId: string) => void;
  aoRegistrarPagamento: (forma: FormaPagamentoEletronico, valorTexto: string) => boolean;
  aoRegistrarNota: (tipo: "RECEBI" | "DEVOLVI", valorTexto: string) => boolean;
  aoEditarNota: (id: string, novoValorTexto: string) => boolean;
  aoFinalizar: () => void;
}

function parseValorCentavos(texto: string): number {
  const limpo = texto.replace(/[^\d.,]/g, "").replace(",", ".");
  const num = Number(limpo);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function FechamentoPdv(propriedades: FechamentoPdvProps) {
  const { finalizando, finalizacaoIncerta, modoPapelAtivo, comandaAtiva, totalContaCentavos, saldoRestanteCentavos } = propriedades;
  const bloqueado = finalizando || finalizacaoIncerta;
  const itens = comandaAtiva?.listarItensAgrupados() ?? [];
  const quantidadeItens = itens.reduce((total, item) => total + item.quantidade, 0);
  const podeLimparEletronicos = propriedades.pagamentos.length > 0 && propriedades.movimentacoesNotas.length === 0;

  // Calculadora discreta de divisão da conta (mantém os dados até finalizar a venda)
  const [divisaoAberta, setDivisaoAberta] = useState(false);
  const [pessoas, setPessoas] = useState(2);
  const [valorManual, setValorManual] = useState<string | null>(null);
  const refDivisao = useRef<HTMLDivElement>(null);
  const totalAnteriorRef = useRef(totalContaCentavos);

  // Só zera automaticamente quando a venda termina (total volta para zero)
  useEffect(() => {
    if (totalAnteriorRef.current > 0 && totalContaCentavos === 0) {
      setPessoas(2);
      setValorManual(null);
      setDivisaoAberta(false);
    }
    totalAnteriorRef.current = totalContaCentavos;
  }, [totalContaCentavos]);

  useEffect(() => {
    if (!divisaoAberta) return;
    function aoClicarFora(evento: MouseEvent) {
      if (refDivisao.current && !refDivisao.current.contains(evento.target as Node)) {
        setDivisaoAberta(false);
      }
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setDivisaoAberta(false);
    }
    document.addEventListener("mousedown", aoClicarFora);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [divisaoAberta]);

  const baseAutomaticaCentavos = saldoRestanteCentavos > 0 ? saldoRestanteCentavos : totalContaCentavos;
  const usandoSaldoRestante = valorManual === null && saldoRestanteCentavos > 0 && saldoRestanteCentavos < totalContaCentavos;
  const valorDividirCentavos = valorManual !== null ? parseValorCentavos(valorManual) : baseAutomaticaCentavos;
  const valorExibidoInput =
    valorManual !== null
      ? valorManual
      : baseAutomaticaCentavos > 0
        ? (baseAutomaticaCentavos / 100).toFixed(2).replace(".", ",")
        : "";

  const cotaBase = Math.floor(valorDividirCentavos / pessoas);
  const restoCentavos = valorDividirCentavos % pessoas;
  const qtdMaior = restoCentavos;
  const qtdMenor = pessoas - restoCentavos;

  return (
    <section id="resumo-comanda" className="fechamento-pdv superficie">
      {modoPapelAtivo && (
        <div className="identificacao-resumo">
          <IdentificacaoComanda
            vendaBalcao={propriedades.vendaBalcao}
            aoAlterarVendaBalcao={propriedades.aoAlterarVendaBalcao}
            bloqueado={bloqueado}
            numero={propriedades.numeroComandaPapel}
            aoAlterarNumero={propriedades.setNumeroComandaPapel}
            mesa={propriedades.mesaPapelSelecionada}
            aoAlterarMesa={propriedades.setMesaPapelSelecionada}
            mesas={propriedades.mesasValidas}
          />
        </div>
      )}

      <div className="cabecalho-conta" style={{ position: "relative" }}>
        <div>
          <h2>
            {modoPapelAtivo
              ? propriedades.vendaBalcao
                ? "Venda de balcão"
                : propriedades.numeroComandaPapel.trim()
                  ? `Resumo da comanda #${propriedades.numeroComandaPapel.trim()}`
                  : "Resumo da comanda"
              : comandaAtiva?.nomeCliente ?? "Selecione uma comanda"}
          </h2>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div ref={refDivisao} style={{ position: "relative" }}>
            <button
              type="button"
              onClick={() => setDivisaoAberta((aberto) => !aberto)}
              aria-expanded={divisaoAberta}
              title="Dividir a conta entre pessoas"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                minHeight: "26px",
                padding: "3px 9px",
                borderRadius: "7px",
                border: "1px solid rgba(255,255,255,0.32)",
                background: divisaoAberta ? "#fff" : "rgba(255,255,255,0.16)",
                color: divisaoAberta ? "#171a1d" : "#fff",
                fontSize: "12px",
                fontWeight: 700,
              }}
            >
              <Users size={14} />
              <span>Dividir</span>
            </button>

            {divisaoAberta && (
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
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                  <strong style={{ fontSize: "13px", color: "#171a1d" }}>Dividir conta</strong>
                  <button
                    type="button"
                    onClick={() => setDivisaoAberta(false)}
                    aria-label="Fechar calculadora"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: "24px",
                      height: "24px",
                      minHeight: "24px",
                      padding: 0,
                      border: 0,
                      borderRadius: "6px",
                      background: "#f2efe7",
                      color: "#5b5852",
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "#6b6454" }}>
                    Valor (R$) {usandoSaldoRestante ? "— falta pagar" : ""}
                  </label>
                  {valorManual !== null && baseAutomaticaCentavos > 0 && (
                    <button
                      type="button"
                      onClick={() => setValorManual(null)}
                      style={{
                        minHeight: "20px",
                        padding: 0,
                        border: 0,
                        background: "transparent",
                        color: "#2563eb",
                        fontSize: "11px",
                        fontWeight: 700,
                        textDecoration: "underline",
                      }}
                    >
                      Usar valor atual
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={valorExibidoInput}
                  onChange={(e) => setValorManual(e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: "34px",
                    padding: "6px 9px",
                    borderRadius: "8px",
                    border: "1px solid #d5ccb7",
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#171a1d",
                    marginBottom: "10px",
                    fontVariantNumeric: "tabular-nums",
                  }}
                />

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#5b5852" }}>Pessoas</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => setPessoas((n) => Math.max(2, n - 1))}
                      aria-label="Diminuir pessoas"
                      style={{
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
                      }}
                    >
                      <Minus size={14} />
                    </button>
                    <strong style={{ minWidth: "24px", textAlign: "center", fontSize: "16px", fontVariantNumeric: "tabular-nums" }}>
                      {pessoas}
                    </strong>
                    <button
                      type="button"
                      onClick={() => setPessoas((n) => Math.min(20, n + 1))}
                      aria-label="Aumentar pessoas"
                      style={{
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
                      }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    padding: "10px",
                    borderRadius: "9px",
                    background: "#f4f6f9",
                    border: "1px solid #cbd5e1",
                    display: "grid",
                    gap: "5px",
                  }}
                >
                  {valorDividirCentavos <= 0 ? (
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
                  {valorDividirCentavos > 0 && (
                    <span style={{ fontSize: "11px", color: "#4f6d54", fontWeight: 700, borderTop: "1px dashed #cbd5e1", paddingTop: "5px" }}>
                      Total exato: {CalculadoraFinanceira.formatarMoedaBRL(valorDividirCentavos)} (0 centavo faltando)
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <span className="selo-itens">
            {quantidadeItens} {quantidadeItens === 1 ? "item" : "itens"}
          </span>
        </div>
      </div>

      <div className="corpo-conta">
        <ItensContaPdv comanda={comandaAtiva} bloqueado={bloqueado} totalCentavos={totalContaCentavos} aoRemover={propriedades.aoRemoverItem} />
        <section className="area-pagamentos-pdv" aria-label="Recebimento da venda">
          <div className="pagamentos-comanda">
            <ConferenciaCedulas
              bloqueado={bloqueado}
              saldoRestanteCentavos={saldoRestanteCentavos}
              totalRecebidoDinheiroCentavos={propriedades.totalRecebidoDinheiroCentavos}
              totalDevolvidoDinheiroCentavos={propriedades.totalDevolvidoDinheiroCentavos}
              liquidoNotasCentavos={propriedades.liquidoNotasCentavos}
              trocoCentavos={propriedades.trocoCentavos}
              movimentacoesNotas={propriedades.movimentacoesNotas}
              aoRemoverNota={propriedades.aoRemoverNota}
              aoRegistrarNota={propriedades.aoRegistrarNota}
              aoEditarNota={propriedades.aoEditarNota}
            />
            <PagamentosEletronicos
              bloqueado={bloqueado}
              pagamentos={propriedades.pagamentos}
              aoAlterar={propriedades.setPagamentos}
              aoRegistrar={propriedades.aoRegistrarPagamento}
            />
          </div>
          {podeLimparEletronicos && (
            <button disabled={bloqueado} className="limpar-pagamentos" onClick={propriedades.aoLimparConferencia}>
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
                {propriedades.trocoCentavos > 0
                  ? "Troco a entregar"
                  : saldoRestanteCentavos > 0
                    ? "Falta pagar"
                    : "Pagamento conferido"}
              </span>
              <strong className={saldoRestanteCentavos > 0 || propriedades.trocoCentavos > 0 ? "valor-pendente" : "valor-quitado"}>
                {CalculadoraFinanceira.formatarMoedaBRL(
                  propriedades.trocoCentavos > 0 ? propriedades.trocoCentavos : saldoRestanteCentavos
                )}
              </strong>
            </div>
            <button
              disabled={finalizando || (!finalizacaoIncerta && !itens.length)}
              className="botao-finalizar"
              onClick={propriedades.aoFinalizar}
            >
              <span>{finalizando ? "Gravando venda…" : finalizacaoIncerta ? "Verificar fechamento" : "Confirmar venda"}</span>
              <ArrowRight size={20} />
            </button>
          </div>
        </section>
      </div>
    </section>
  );
}