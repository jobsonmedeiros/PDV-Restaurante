"use client";
import { useRef, useState } from "react";
import { usePaginacaoPorEspaco } from "@/presentation/hooks/usePaginacaoPorEspaco";
import { PaginacaoCompacta } from "./PaginacaoCompacta";
import type { Dispatch, SetStateAction } from "react";
import { CreditCard, Check, X, ArrowDownLeft } from "lucide-react";
import { CalculadoraFinanceira, type FormaPagamentoEletronico, type RegistroPagamentoEletronico } from "@/domain/services/CalculadoraFinanceira";
interface Propriedades { bloqueado: boolean; pagamentos: RegistroPagamentoEletronico[]; aoAlterar: Dispatch<SetStateAction<RegistroPagamentoEletronico[]>>; aoRegistrar: (forma: FormaPagamentoEletronico, valor: string) => boolean }
function IconePix({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M9.88 2.88a3 3 0 0 1 4.24 0L17.24 6h-1.41a2 2 0 0 0-1.42.59L12 9l-2.41-2.41A2 2 0 0 0 8.17 6H6.76l3.12-3.12Zm4.24 18.24a3 3 0 0 1-4.24 0L6.76 18h1.41a2 2 0 0 0 1.42-.59L12 15l2.41 2.41a2 2 0 0 0 1.42.59h1.41l-3.12 3.12Z" />
    <path d="m21.12 9.88-2.38-2.38h-2.91a.5.5 0 0 0-.36.15l-2.94 2.94a.75.75 0 0 1-1.06 0L8.53 7.65a.5.5 0 0 0-.36-.15H5.26L2.88 9.88a3 3 0 0 0 0 4.24l2.38 2.38h2.91a.5.5 0 0 0 .36-.15l2.94-2.94a.75.75 0 0 1 1.06 0l2.94 2.94a.5.5 0 0 0 .36.15h2.91l2.38-2.38a3 3 0 0 0 0-4.24Z" />
  </svg>;
}
const formas = [{ id: "PIX", rotulo: "Pix", icone: IconePix }, { id: "DEBITO", rotulo: "Débito", icone: CreditCard }, { id: "CREDITO", rotulo: "Crédito", icone: CreditCard }] as const;
export function PagamentosEletronicos({ bloqueado, pagamentos, aoAlterar, aoRegistrar }: Propriedades) {
  const [forma, setForma] = useState<FormaPagamentoEletronico>("PIX"); const [valor, setValor] = useState("");
  const elemento = useRef<HTMLDivElement>(null);
  const paginacao = usePaginacaoPorEspaco(elemento, pagamentos.length, 44, false, true);
  return <section className="pagamentos-eletronicos"><div className="titulo-pagamento"><h3>Pix e cartões</h3><span>Confirmação manual</span></div>
    <div className="formas-pagamento">{formas.map(item => <button type="button" aria-pressed={forma === item.id} disabled={bloqueado} key={item.id} onClick={() => setForma(item.id)} className={forma === item.id ? "selecionada" : ""}><item.icone size={18} />{item.rotulo}</button>)}</div>
    <div className="linha-campo"><label className="campo-moeda"><span>R$</span><input aria-label={"Valor em " + formas.find(item => item.id === forma)?.rotulo} inputMode="decimal" disabled={bloqueado} value={valor} placeholder="0,00" onChange={evento => setValor(evento.target.value)} /></label><button type="button" className="botao-suave" disabled={bloqueado} onClick={() => { if (aoRegistrar(forma, valor)) setValor(""); }}><ArrowDownLeft size={17} />Receber</button></div>
    <p className="instrucao-eletronica">Confira o recebimento na maquininha ou no app antes de confirmar.</p>
    <div className="lista-pagamentos-eletronicos" ref={elemento}>{pagamentos.slice(paginacao.inicio, paginacao.fim).map(pagamento => <div className="pagamento-confirmado" key={pagamento.id}><Check size={16} /><span>{formas.find(item => item.id === pagamento.forma)?.rotulo} confirmado</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(pagamento.valorCentavos)}</strong><button disabled={bloqueado} aria-label="Remover pagamento" onClick={() => aoAlterar(lista => lista.filter(item => item.id !== pagamento.id))}><X size={16} /></button></div>)}</div>
    <PaginacaoCompacta {...paginacao} nome="pagamentos eletrônicos" />
  </section>;
}
