"use client";

import React from "react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { DadosReciboVenda } from "@/actions/devolucoes";

interface ReciboTermicoProps {
  recibo: DadosReciboVenda;
  larguraMm: 58 | 80;
}

export function ReciboTermico({ recibo, larguraMm }: ReciboTermicoProps) {
  return (
    <div
      className={`bg-white text-black font-mono text-xs p-3 mx-auto border border-dashed border-slate-400 print:border-none print:p-0 ${
        larguraMm === 58 ? "w-[220px]" : "w-[300px]"
      }`}
    >
      <div className="text-center border-b border-dashed border-black pb-2 mb-2">
        <p className="font-bold text-sm">RESTAURANTE DO CHEF</p>
        <p className="text-[10px]">- COMIDA REGIONAL</p>
        <p className="text-[10px]">CNPJ: 70.683.559/0001-49</p>
        <p className="text-[10px]">Av. Pres. Nilo Peçanha, 692 - Bessa</p>
        <p className="text-[10px]">João Pessoa - PB, 58035-200</p>
        <p className="text-[10px]">Telefone: (83) 98184-1310</p>
        <p className="text-[10px]">COMPROVANTE INTERNO</p>
        <p className="text-[10px]">*** SEM VALOR FISCAL ***</p>
      </div>

      <div className="text-[11px] space-y-0.5 border-b border-dashed border-black pb-2 mb-2">
        <p>Código: <strong>{recibo.codigoDiario}</strong></p>
        {recibo.numeroComandaPapel && <p>Comanda Papel: #{recibo.numeroComandaPapel}</p>}
        <p>Cliente/Mesa: {recibo.nomeResponsavel}</p>
        <p>Data/Hora: {recibo.dataHoraFormatada}</p>
        <p>Operador: {recibo.operadorNome}</p>
        {recibo.status === "CANCELADA" && (
          <p className="font-bold text-center border border-black py-0.5 mt-1">
            *** VENDA CANCELADA ***
          </p>
        )}
      </div>

      <div className="border-b border-dashed border-black pb-2 mb-2 space-y-1">
        <p className="font-bold text-[11px]">ITENS CONSUMIDOS</p>
        {recibo.itens.map((item) => (
          <div key={item.id} className="flex justify-between text-[11px]">
            <span>{item.quantidade}x {item.nomeHistorico}</span>
            <span>{CalculadoraFinanceira.formatarMoedaBRL(item.subtotalCentavos)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-1 text-[11px] border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between font-bold text-xs">
          <span>TOTAL DA CONTA</span>
          <span>{CalculadoraFinanceira.formatarMoedaBRL(recibo.valorTotalCentavos)}</span>
        </div>

        {recibo.pagamentos.map((pg) => (
          <div key={pg.id} className="flex justify-between">
            <span>Pgto ({pg.forma}):</span>
            <span>{CalculadoraFinanceira.formatarMoedaBRL(pg.valorCentavos)}</span>
          </div>
        ))}

        {recibo.eventosCedula.length > 0 && (
          <div className="pt-1 text-[10px] space-y-0.5">
            <p className="font-bold">Movimentação Cédulas:</p>
            {recibo.eventosCedula.map((ev) => (
              <div key={ev.id} className="flex justify-between">
                <span>{ev.tipo === "RECEBI" ? "+ Recebi:" : "- Devolvi:"}</span>
                <span>{CalculadoraFinanceira.formatarMoedaBRL(ev.valorCentavos)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-between font-bold pt-1">
          <span>Troco Final:</span>
          <span>{CalculadoraFinanceira.formatarMoedaBRL(recibo.trocoCentavos)}</span>
        </div>
      </div>

      <p className="text-center text-[10px]">Obrigado pela preferência!</p>
    </div>
  );
}
