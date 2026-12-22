"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, CloudOff, RefreshCw } from "lucide-react";

interface EstadoSincronizacao {
  nuvemAtiva: boolean;
  pendentes: number;
  online: boolean;
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

export function StatusSincronizacao({ compacto = false }: { compacto?: boolean }) {
  const [estado, setEstado] = useState<EstadoSincronizacao | null>(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [erro, setErro] = useState("");
  const emAndamento = useRef(false);
  const pendentesAtuais = useRef(0);

  const consultar = useCallback(async (): Promise<EstadoSincronizacao | null> => {
    try {
      const resposta = await fetch("/api/sincronizacao/status", { cache: "no-store" });
      const dados: unknown = await resposta.json();
      if (!ehObjeto(dados) || typeof dados.nuvemAtiva !== "boolean"
        || typeof dados.pendentes !== "number" || !Number.isSafeInteger(dados.pendentes)) {
        throw new Error("O servidor retornou um status de sincronização inválido.");
      }
      if (!dados.nuvemAtiva) {
        pendentesAtuais.current = dados.pendentes;
        setEstado(null);
        return null;
      }
      const novoEstado = { nuvemAtiva: true, pendentes: dados.pendentes, online: resposta.ok };
      pendentesAtuais.current = dados.pendentes;
      setEstado(novoEstado);
      if (resposta.ok) setErro("");
      return novoEstado;
    } catch (falha) {
      setEstado((atual) => atual
        ? { ...atual, online: false }
        : { nuvemAtiva: true, pendentes: pendentesAtuais.current, online: false });
      if (falha instanceof Error) console.error("Não foi possível consultar a sincronização.", falha);
      return { nuvemAtiva: true, pendentes: pendentesAtuais.current, online: false };
    }
  }, []);

  const sincronizar = useCallback(async () => {
    if (emAndamento.current) return;
    emAndamento.current = true;
    setSincronizando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/sincronizacao", { method: "POST" });
      if (!resposta.ok) throw new Error(`A sincronização respondeu com HTTP ${resposta.status}.`);
      await consultar();
    } catch (falha) {
      console.error("A sincronização manual não foi concluída.", falha);
      setErro("Não foi possível sincronizar. Confira a conexão e tente novamente.");
      await consultar();
    } finally {
      emAndamento.current = false;
      setSincronizando(false);
    }
  }, [consultar]);

  useEffect(() => {
    const atualizar = async () => {
      const atual = await consultar();
      if (atual?.nuvemAtiva && atual.online) await sincronizar();
    };
    const aoSincronizar = () => { void consultar(); };
    void consultar();
    const intervalo = window.setInterval(() => { void atualizar(); }, 10 * 60 * 1000);
    window.addEventListener("pdv:sincronizacao-atualizada", aoSincronizar);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener("pdv:sincronizacao-atualizada", aoSincronizar);
    };
  }, [consultar, sincronizar]);

  if (!estado?.nuvemAtiva) return null;
  const sincronizado = estado.online && estado.pendentes === 0;
  const rotulo = sincronizado
    ? "Online / Sincronizado"
    : `${estado.online ? "Online" : "Offline"} / ${estado.pendentes} pendentes`;

  return (
    <div className={`flex flex-nowrap items-center gap-2 whitespace-nowrap ${compacto ? "justify-end" : ""}`}>
      <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
        sincronizado
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-amber-200 bg-amber-50 text-amber-900"
      }`} role="status" aria-live="polite">
        {sincronizado
          ? <CircleCheck size={15} aria-hidden="true" />
          : <CloudOff size={15} aria-hidden="true" />}
        {rotulo}
      </span>
      <button
        type="button"
        onClick={() => { void sincronizar(); }}
        disabled={sincronizando}
        title={erro || undefined}
        className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
      >
        <RefreshCw size={14} className={sincronizando ? "animate-spin" : ""} aria-hidden="true" />
        {sincronizando ? "Sincronizando…" : "Sincronizar Agora"}
      </button>
    </div>
  );
}
