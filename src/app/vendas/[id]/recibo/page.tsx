"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  obterReciboVendaAction,
  registrarDevolucaoVendaAction,
  DadosReciboVenda,
} from "@/actions/devolucoes";
import { ReciboTermico } from "@/presentation/components/ReciboTermico";
import { ModalPinGerente } from "@/presentation/components/ModalPinGerente";

function ConteudoReciboVenda() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const comandaId = parseInt(params.id, 10);

  const [recibo, setRecibo] = useState<DadosReciboVenda | null>(null);
  const [larguraMm, setLarguraMm] = useState<58 | 80>(80);
  const [motivoDevolucao, setMotivoDevolucao] = useState("");
  const [modalDevolucaoAberto, setModalDevolucaoAberto] = useState(false);
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (!isNaN(comandaId)) {
      obterReciboVendaAction(comandaId).then((res) => {
        if (res.sucesso && res.recibo) setRecibo(res.recibo);
        else setAviso(res.erro || "Recibo não encontrado.");
      });
    }
  }, [comandaId]);

  if (!recibo) {
    return (
      <div className="p-6 text-sm font-bold text-slate-700 space-y-3">
        <p>{aviso || "Carregando recibo..."}</p>
        <button type="button" onClick={() => router.push("/pdv")} className="bg-slate-900 text-white px-3 py-1.5 rounded text-xs cursor-pointer">
          Voltar ao PDV
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-4 space-y-4 print:bg-white print:p-0">
      <ModalPinGerente
        aberto={modalDevolucaoAberto}
        titulo="Estornar / Cancelar Venda"
        descricao={`Confirme o cancelamento da venda ${recibo.codigoDiario} com o PIN do Gerente.`}
        mensagemErro={erroModal}
        aoConfirmar={async (pin) => {
          const res = await registrarDevolucaoVendaAction({
            comandaId: recibo.id,
            motivo: motivoDevolucao || "Devolução solicitada no caixa",
            pinGerente: pin,
          });
          if (!res.sucesso) {
            setErroModal(res.erro || "Erro ao estornar venda.");
            return;
          }
          setModalDevolucaoAberto(false);
          const atualizado = await obterReciboVendaAction(recibo.id);
          if (atualizado.recibo) setRecibo(atualizado.recibo);
        }}
        aoCancelar={() => {
          setModalDevolucaoAberto(false);
          setErroModal(null);
        }}
      />

      <div className="max-w-md mx-auto bg-white rounded-xl shadow p-3 flex flex-wrap justify-between items-center gap-2 print:hidden">
        <div className="flex gap-1">
          <button type="button" onClick={() => setLarguraMm(58)} className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${larguraMm === 58 ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
            58mm
          </button>
          <button type="button" onClick={() => setLarguraMm(80)} className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${larguraMm === 80 ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
            80mm
          </button>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => window.print()} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer">
            Imprimir Recibo
          </button>
          <button type="button" onClick={() => router.push("/pdv")} className="bg-slate-200 text-slate-900 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer">
            Voltar ao PDV
          </button>
        </div>
      </div>

      <ReciboTermico recibo={recibo} larguraMm={larguraMm} />

      {recibo.status !== "CANCELADA" && (
        <div className="max-w-md mx-auto bg-white rounded-xl shadow p-3 space-y-2 print:hidden">
          <p className="text-xs font-bold text-red-800">Precisa estornar esta venda?</p>
          <div className="flex gap-2">
            <input type="text" placeholder="Motivo da devolução..." value={motivoDevolucao} onChange={(e) => setMotivoDevolucao(e.target.value)} className="flex-1 border rounded px-2.5 py-1.5 text-xs" />
            <button type="button" onClick={() => setModalDevolucaoAberto(true)} className="bg-red-700 text-white px-3 py-1.5 rounded text-xs font-bold cursor-pointer">
              Estornar (Gerente)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaginaReciboVenda() {
  return (
    <Suspense fallback={<div className="p-6 text-sm font-bold text-slate-600">Carregando comprovante...</div>}>
      <ConteudoReciboVenda />
    </Suspense>
  );
}
