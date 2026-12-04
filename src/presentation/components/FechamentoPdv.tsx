"use client";

import React, { useState } from "react";
import { Comanda } from "@/domain/entities/Comanda";
import {
  CalculadoraFinanceira,
  FormaPagamentoEletronico,
  RegistroPagamentoEletronico,
  MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";

interface FechamentoPdvProps {
  modoPapelAtivo: boolean;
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
  setMovimentacoesNotas: React.Dispatch<React.SetStateAction<MovimentacaoNota[]>>;
  aoRemoverItem: (itemId: string) => void;
  aoRegistrarPagamento: (forma: FormaPagamentoEletronico, valorTexto: string) => void;
  aoRegistrarNota: (tipo: "RECEBI" | "DEVOLVI", valorTexto: string) => void;
  aoEditarNota: (id: string, novoValorTexto: string) => void;
  aoFinalizar: () => void;
}

const FORMAS_ELETRONICAS: { id: FormaPagamentoEletronico; rotulo: string }[] = [
  { id: "PIX", rotulo: "Pix" },
  { id: "DEBITO", rotulo: "Débito" },
  { id: "CREDITO", rotulo: "Crédito" },
];

export function FechamentoPdv({
  finalizando, finalizacaoIncerta, aoLimparConferencia,
  modoPapelAtivo, numeroComandaPapel, setNumeroComandaPapel,
  mesaPapelSelecionada, setMesaPapelSelecionada, mesasValidas,
  comandaAtiva, totalContaCentavos, saldoRestanteCentavos,
  totalRecebidoDinheiroCentavos, totalDevolvidoDinheiroCentavos,
  liquidoNotasCentavos, trocoCentavos, pagamentos, setPagamentos,
  movimentacoesNotas, setMovimentacoesNotas, aoRemoverItem,
  aoRegistrarPagamento, aoRegistrarNota, aoEditarNota, aoFinalizar,
}: FechamentoPdvProps) {
  const bloqueado = finalizando || finalizacaoIncerta;
  const [formaPgto, setFormaPgto] = useState<FormaPagamentoEletronico>("PIX");
  const [valorPgto, setValorPgto] = useState("");
  const [valorNota, setValorNota] = useState("");

  return (
    <div className={`${modoPapelAtivo ? "lg:col-span-5" : "lg:col-span-4"} bg-white rounded-xl shadow p-2.5 flex flex-col justify-between gap-2 min-h-0`}>
      <div className="flex flex-col min-h-0 flex-1">
        {modoPapelAtivo && (
          <div className="mb-1.5 bg-amber-50 p-2 rounded-lg border border-amber-300 grid grid-cols-12 gap-2 items-center shrink-0">
            <div className="col-span-4">
              <label className="block text-[10px] font-extrabold text-amber-950">Nº Comanda *</label>
              <input disabled={bloqueado} type="text" placeholder="Ex: 014" value={numeroComandaPapel} onChange={(e) => setNumeroComandaPapel(e.target.value)} className="w-full border border-amber-400 rounded px-2 py-1 text-xs font-black bg-white" />
            </div>
            <div className="col-span-8">
              <span className="block text-[10px] font-bold text-amber-900">Mesa (opcional):</span>
              <div className="flex flex-wrap gap-1 max-h-12 overflow-y-auto">
                <button disabled={bloqueado} type="button" onClick={() => setMesaPapelSelecionada(null)} className={`px-1.5 py-0.5 rounded text-[11px] font-bold cursor-pointer ${mesaPapelSelecionada === null ? "bg-amber-700 text-white" : "bg-white border border-amber-300 text-amber-900"}`}>Balcão</button>
                {mesasValidas.map((n) => (
                  <button disabled={bloqueado} key={n} type="button" onClick={() => setMesaPapelSelecionada(n)} className={`w-6 py-0.5 rounded text-[11px] font-bold cursor-pointer ${mesaPapelSelecionada === n ? "bg-amber-700 text-white" : "bg-white border border-amber-300 text-amber-900"}`}>{n}</button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center bg-slate-100 px-3 py-1.5 rounded mb-1.5 shrink-0">
          <span className="text-xs font-bold">TOTAL DA CONTA</span>
          <span className="text-lg font-black text-emerald-700">{CalculadoraFinanceira.formatarMoedaBRL(totalContaCentavos)}</span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y border rounded p-1.5 bg-slate-50 min-h-0">
          {comandaAtiva?.listarItens().map((item) => (
            <div key={item.id} className="py-1 flex justify-between items-center text-xs">
              <div>
                <p className="font-bold leading-tight">{item.quantidade}x {item.produto.nome}</p>
                <p className="text-[10px] text-slate-500">Por: {item.inseridoPorNome}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold">{CalculadoraFinanceira.formatarMoedaBRL(comandaAtiva!.calcularSubtotalItemCentavos(item.id))}</span>
                <button disabled={bloqueado} type="button" onClick={() => aoRemoverItem(item.id)} className="text-red-600 font-bold px-1.5 border rounded cursor-pointer">X</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t pt-1.5 space-y-1.5 shrink-0">
        <div className="grid grid-cols-3 gap-1">
          {FORMAS_ELETRONICAS.map((f) => (
            <button disabled={bloqueado}
              key={f.id}
              type="button"
              onClick={() => setFormaPgto(f.id)}
              className={`py-1 rounded text-xs font-extrabold border cursor-pointer ${
                formaPgto === f.id ? "bg-slate-900 text-white border-slate-900" : "bg-slate-100 text-slate-700 border-slate-300"
              }`}
            >
              {f.rotulo}
            </button>
          ))}
        </div>

        <div className="flex gap-1">
          <input disabled={bloqueado} type="text" placeholder={`Valor ${formaPgto} R$`} value={valorPgto} onChange={(e) => setValorPgto(e.target.value)} className="flex-1 border rounded px-2 py-1 text-xs font-bold" />
          <button disabled={bloqueado} type="button" onClick={() => { aoRegistrarPagamento(formaPgto, valorPgto); setValorPgto(""); }} className="bg-slate-800 text-white px-2.5 py-1 rounded text-xs font-bold cursor-pointer">+ Confirmar</button>
        </div>

        {pagamentos.map((p) => (
          <div key={p.id} className="flex justify-between text-[11px] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
            <span>{p.forma} (Confirmado)</span>
            <div className="flex items-center gap-1.5">
              <span className="font-bold">{CalculadoraFinanceira.formatarMoedaBRL(p.valorCentavos)}</span>
              <button disabled={bloqueado} type="button" onClick={() => setPagamentos((l) => l.filter((x) => x.id !== p.id))} className="text-red-600 font-bold cursor-pointer">x</button>
            </div>
          </div>
        ))}

        <div className="bg-amber-50 border border-amber-300 rounded-lg p-1.5 space-y-1">
          <div className="grid grid-cols-3 gap-1 bg-white/80 p-1 rounded border border-amber-200 text-[11px] text-center">
            <div>
              <span className="block text-[10px] text-emerald-700 font-bold">Recebido (+)</span>
              <strong className="text-emerald-800">{CalculadoraFinanceira.formatarMoedaBRL(totalRecebidoDinheiroCentavos)}</strong>
            </div>
            <div>
              <span className="block text-[10px] text-red-700 font-bold">Devolvido (-)</span>
              <strong className="text-red-800">{CalculadoraFinanceira.formatarMoedaBRL(totalDevolvidoDinheiroCentavos)}</strong>
            </div>
            <div>
              <span className="block text-[10px] text-amber-900 font-bold">Líquido</span>
              <strong className="text-amber-950">{CalculadoraFinanceira.formatarMoedaBRL(liquidoNotasCentavos)}</strong>
            </div>
          </div>

          <div className="flex gap-1">
            <input disabled={bloqueado} type="text" placeholder="Valor R$" value={valorNota} onChange={(e) => setValorNota(e.target.value)} className="flex-1 border border-amber-300 rounded px-2 py-1 text-xs font-bold bg-white" />
            <button disabled={bloqueado} type="button" onClick={() => { aoRegistrarNota("RECEBI", valorNota); setValorNota(""); }} className="bg-emerald-600 text-white px-2.5 py-1 rounded text-xs font-extrabold cursor-pointer">Recebi</button>
            <button disabled={bloqueado} type="button" onClick={() => { aoRegistrarNota("DEVOLVI", valorNota); setValorNota(""); }} className="bg-amber-600 text-white px-2.5 py-1 rounded text-xs font-extrabold cursor-pointer">Devolvi</button>
          </div>

          {movimentacoesNotas.length > 0 && (
            <div className="max-h-16 overflow-y-auto space-y-1">
              {movimentacoesNotas.map((m) => (
                <div key={m.id} className="flex justify-between items-center bg-white px-2 py-0.5 rounded border text-[11px]">
                  <span className="font-bold">{m.tipo === "RECEBI" ? "RECEBI (+)" : "DEVOLVI (-)"}</span>
                  <div className="flex items-center gap-1">
                    <input disabled={bloqueado} type="text" defaultValue={(m.valorCentavos / 100).toFixed(2).replace(".", ",")} onBlur={(e) => aoEditarNota(m.id, e.target.value)} className="w-16 border rounded px-1 text-[11px] font-bold text-right" />
                    <button disabled={bloqueado} type="button" onClick={() => setMovimentacoesNotas((l) => l.filter((x) => x.id !== m.id))} className="text-red-500 font-bold px-1 cursor-pointer">x</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between pt-0.5 border-t border-amber-200 text-xs font-black text-amber-900">
            <span>Troco a devolver:</span>
            <span>{CalculadoraFinanceira.formatarMoedaBRL(trocoCentavos)}</span>
          </div>
        </div>

        <button disabled={bloqueado} type="button" onClick={aoLimparConferencia} className="border rounded p-2 font-bold">Limpar conferência de pagamento</button>
        <div className="flex justify-between text-xs font-bold">
          <span>Falta pagar:</span>
          <span className="text-red-600">{CalculadoraFinanceira.formatarMoedaBRL(saldoRestanteCentavos)}</span>
        </div>

        <button disabled={finalizando} type="button" onClick={aoFinalizar} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-2 rounded-lg text-sm cursor-pointer">
          {finalizando ? "Gravando venda…" : finalizacaoIncerta ? "Verificar fechamento" : "Confirmar pagamento e fechar conta"}
        </button>
      </div>
    </div>
  );
}
