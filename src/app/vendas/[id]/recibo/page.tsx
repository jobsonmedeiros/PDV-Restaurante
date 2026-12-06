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
      }).catch(() => setAviso("Não foi possível carregar. Confira a sessão e o servidor."));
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
    <div className="min-h-screen bg-slate-100 p-4 print:bg-white print:p-0">
      <style>{"@media print { @page { size: " + larguraMm + "mm auto; margin: 2mm; } }"}</style>
      <ModalPinGerente
        aberto={modalDevolucaoAberto}
        titulo="Estornar / Cancelar Venda"
        descricao={`Confirme que a devolução foi realizada também na maquininha ou Pix e autorize o cancelamento da venda ${recibo.codigoDiario} com o PIN do Gerente.`}
        mensagemErro={erroModal}
        aoConfirmar={async (pin) => {
          const res = await registrarDevolucaoVendaAction({
            comandaId: recibo.id,
            motivo: motivoDevolucao,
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

      <main className="layout-recibo-venda mx-auto grid w-full max-w-3xl grid-cols-1 items-start gap-4 md:grid-cols-[300px_minmax(0,1fr)] print:block">
        <ReciboTermico recibo={recibo} larguraMm={larguraMm} />

        <aside className="controles-recibo-venda grid gap-3 print:hidden">
          {aviso && <p role="status" className="rounded-lg border border-amber-300 bg-amber-100 p-3 text-sm text-amber-950">{aviso}</p>}

          <section className="rounded-xl bg-white p-4 shadow">
            <h2 className="mb-3 text-sm font-bold text-slate-800">Impressão do recibo</h2>
            <div className="mb-3 flex gap-2" role="group" aria-label="Largura do papel">
              <button type="button" aria-pressed={larguraMm === 58} onClick={() => setLarguraMm(58)} className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-bold ${larguraMm === 58 ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-800"}`}>
                58 mm
              </button>
              <button type="button" aria-pressed={larguraMm === 80} onClick={() => setLarguraMm(80)} className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-bold ${larguraMm === 80 ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-800"}`}>
                80 mm
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white">
                Imprimir
              </button>
              <button type="button" onClick={() => router.push("/pdv")} className="min-h-11 rounded-lg bg-slate-200 px-3 text-sm font-bold text-slate-900">
                Voltar ao PDV
              </button>
            </div>
          </section>

          {recibo.status !== "CANCELADA" && (
            <section className="rounded-xl bg-white p-4 shadow">
              <h2 className="mb-3 text-sm font-bold text-red-800">Estornar esta venda</h2>
              <div className="flex gap-2">
                <input type="text" aria-label="Motivo da devolução" placeholder="Motivo da devolução" value={motivoDevolucao} onChange={(e) => setMotivoDevolucao(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm" />
                <button type="button" onClick={() => { if (!motivoDevolucao.trim()) { setAviso("Informe o motivo da devolução."); return; } setModalDevolucaoAberto(true); }} className="min-h-11 shrink-0 rounded-lg bg-red-700 px-3 text-sm font-bold text-white">
                  Estornar
                </button>
              </div>
            </section>
          )}
        </aside>
      </main>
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
