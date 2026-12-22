"use client";

import { useState } from "react";
import type { ProdutoResumoEstoque } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { mensagemErroRespostaApi } from "@/presentation/services/mensagemErroRespostaApi";
import { sincronizarNuvemSilenciosamente } from "@/presentation/services/sincronizarNuvemSilenciosamente";

export function ModalAjusteEstoque({ produto, aoFechar, aoSalvar }: {
  produto: ProdutoResumoEstoque;
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [quantidade, setQuantidade] = useState("");
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    const valor = Number(quantidade);
    if (!Number.isSafeInteger(valor) || valor === 0) {
      setErro("Informe uma quantidade inteira diferente de zero.");
      return;
    }
    if (!observacao.trim()) {
      setErro("Descreva o motivo do ajuste, como contagem ou avaria.");
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/estoque/ajuste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produtoId: produto.id, quantidade: valor, observacao }),
      });
      if (!resposta.ok) throw new Error(await mensagemErroRespostaApi(resposta, "O ajuste não foi registrado."));
      void sincronizarNuvemSilenciosamente();
      aoSalvar();
      aoFechar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível registrar o ajuste.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
      <form role="dialog" aria-modal="true" aria-labelledby="titulo-ajuste" onSubmit={enviar}
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
        <div>
          <h2 id="titulo-ajuste" className="text-lg font-bold text-slate-900">Ajustar {produto.nome}</h2>
          <p className="mt-1 text-sm text-slate-600">Informe um valor positivo para acrescentar ou negativo para retirar.</p>
        </div>
        <label className="block text-sm font-medium text-slate-800">
          Variação do estoque
          <input autoFocus type="number" step="1" value={quantidade} onChange={(evento) => setQuantidade(evento.target.value)}
            placeholder="Ex.: -2 ou 5" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 tabular-nums" />
        </label>
        <label className="block text-sm font-medium text-slate-800">
          Observação obrigatória
          <textarea value={observacao} onChange={(evento) => setObservacao(evento.target.value)}
            placeholder="Contagem, avaria..." maxLength={500}
            className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        {erro && <p className="text-sm font-medium text-red-700" role="alert">{erro}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={salvando} onClick={aoFechar}
            className="min-h-11 rounded-lg border border-slate-300 px-4 font-semibold text-slate-700">Cancelar</button>
          <button type="submit" disabled={salvando}
            className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white">
            {salvando ? "Salvando…" : "Registrar ajuste"}
          </button>
        </div>
      </form>
    </div>
  );
}
