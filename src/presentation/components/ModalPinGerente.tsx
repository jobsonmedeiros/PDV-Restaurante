"use client";

import React, { useState } from "react";

interface ModalPinGerenteProps {
  aberto: boolean;
  titulo: string;
  descricao: string;
  mensagemErro?: string | null;
  aoConfirmar: (pin: string) => void;
  aoCancelar: () => void;
}

export function ModalPinGerente({
  aberto,
  titulo,
  descricao,
  mensagemErro,
  aoConfirmar,
  aoCancelar,
}: ModalPinGerenteProps) {
  const [pin, setPin] = useState("");

  if (!aberto) return null;

  function lidarComEnvio(e: React.FormEvent) {
    e.preventDefault();
    aoConfirmar(pin);
    setPin("");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={lidarComEnvio} className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl space-y-4">
        <div>
          <h3 className="text-base font-black text-slate-900">{titulo}</h3>
          <p className="mt-1 text-xs text-slate-600">{descricao}</p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          placeholder="Digite o PIN do Gerente"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center text-lg font-bold tracking-widest"
        />

        {mensagemErro && (
          <p className="rounded bg-red-50 p-2 text-xs font-bold text-red-700">{mensagemErro}</p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              setPin("");
              aoCancelar();
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            Autorizar
          </button>
        </div>
      </form>
    </div>
  );
}
