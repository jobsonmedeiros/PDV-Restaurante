"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  autenticarOperadorAction,
  listarOperadoresAtivosAction,
  PerfilUsuario,
} from "@/actions/autenticacao";

interface OperadorCard {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Limpar", "0", "Apagar"];

export default function PaginaLogin() {
  const router = useRouter();
  const [operadores, setOperadores] = useState<OperadorCard[]>([]);
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    setPin("");
    listarOperadoresAtivosAction().then((lista) => {
      setOperadores(lista);
      if (lista.length > 0) setSelecionadoId(lista[0].id);
    });
  }, []);

  function pressionarTecla(tecla: string) {
    setErro("");
    if (tecla === "Limpar") {
      setPin("");
      return;
    }
    if (tecla === "Apagar") {
      setPin((atual) => atual.slice(0, -1));
      return;
    }
    if (pin.length < 8) {
      setPin((atual) => atual + tecla);
    }
  }

  async function confirmarAcesso(e: React.FormEvent) {
    e.preventDefault();
    if (!pin) {
      setErro("Digite seu PIN pessoal.");
      return;
    }

    setCarregando(true);
    setErro("");

    const resposta = await autenticarOperadorAction(pin, false, selecionadoId ?? undefined);
    setCarregando(false);

    if (!resposta.sucesso || !resposta.operador) {
      setErro(resposta.erro || "PIN inválido.");
      setPin("");
      return;
    }

    if (resposta.operador.perfil === "CAIXA" || resposta.operador.perfil === "GERENTE") {
      router.push("/pdv");
    } else {
      router.push("/painel");
    }
  }
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-2xl grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <div>
            <h1 className="text-xl font-black text-slate-900">PDV Restaurante Bessa</h1>
            <p className="text-xs text-slate-500">Selecione seu perfil ou digite seu PIN</p>
          </div>

          <div className="grid grid-cols-1 gap-2 max-h-72 overflow-y-auto pr-1">
            {operadores.map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => {
                  setSelecionadoId(op.id);
                  setPin("");
                  setErro("");
                }}
                className={`p-3 rounded-xl border text-left flex justify-between items-center cursor-pointer transition ${
                  selecionadoId === op.id
                    ? "bg-emerald-50 border-emerald-600 text-emerald-950 font-bold"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span className="text-sm font-bold">{op.nome}</span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                  {op.perfil}
                </span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={confirmarAcesso} className="flex flex-col justify-between space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1 text-center">
              PIN Pessoal
            </label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Digite o PIN"
              className="w-full border-2 border-slate-300 rounded-xl py-2.5 text-center text-2xl font-black tracking-widest bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {TECLAS.map((tecla) => (
              <button
                key={tecla}
                type="button"
                onClick={() => pressionarTecla(tecla)}
                className={`py-2.5 rounded-xl font-extrabold text-sm border cursor-pointer ${
                  tecla === "Limpar" || tecla === "Apagar"
                    ? "bg-amber-50 border-amber-300 text-amber-900 text-xs"
                    : "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900"
                }`}
              >
                {tecla}
              </button>
            ))}
          </div>

          {erro && (
            <p className="bg-red-50 text-red-700 text-xs font-bold p-2 rounded-lg text-center">
              {erro}
            </p>
          )}

          <button
            type="submit"
            disabled={carregando}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold py-3 rounded-xl text-base cursor-pointer"
          >
            {carregando ? "Validando..." : "Entrar no Sistema"}
          </button>
        </form>
      </div>
    </div>
  );
}
