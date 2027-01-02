"use client";

import { useState } from "react";
import { Fuel, Motorbike, Pencil, Trash2 } from "lucide-react";
import {
  desativarMotoboyAction,
  salvarMotoboyAction,
} from "@/actions/entregas";

export interface MotoboyResumo {
  id: string;
  nome: string;
  telefone: string | null;
  endereco: string | null;
  motoMarca: string | null;
  motoModelo: string | null;
  motoPlaca: string | null;
  kmPorLitroDecimos: number;
}

function formatarDecimos(decimos: number): string {
  return (decimos / 10).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function PainelMotoboys({
  motoboys,
  precoGasolinaTexto,
  aoMudarPrecoGasolina,
  aoRecarregar,
  aoAviso,
}: {
  motoboys: MotoboyResumo[];
  precoGasolinaTexto: string;
  aoMudarPrecoGasolina: (valor: string) => void;
  aoRecarregar: () => Promise<void>;
  aoAviso: (mensagem: string) => void;
}) {
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [motoMarca, setMotoMarca] = useState("");
  const [motoModelo, setMotoModelo] = useState("");
  const [motoPlaca, setMotoPlaca] = useState("");
  const [kmPorLitroTexto, setKmPorLitroTexto] = useState("35,0");
  const [salvando, setSalvando] = useState(false);

  function limparFormulario() {
    setEditandoId(null);
    setNome("");
    setTelefone("");
    setEndereco("");
    setMotoMarca("");
    setMotoModelo("");
    setMotoPlaca("");
    setKmPorLitroTexto("35,0");
  }

  function preencherEdicao(m: MotoboyResumo) {
    setEditandoId(m.id);
    setNome(m.nome);
    setTelefone(m.telefone ?? "");
    setEndereco(m.endereco ?? "");
    setMotoMarca(m.motoMarca ?? "");
    setMotoModelo(m.motoModelo ?? "");
    setMotoPlaca(m.motoPlaca ?? "");
    setKmPorLitroTexto(formatarDecimos(m.kmPorLitroDecimos));
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    aoAviso("");
    try {
      const r = await salvarMotoboyAction({
        id: editandoId ?? undefined,
        nome,
        telefone,
        endereco,
        motoMarca,
        motoModelo,
        motoPlaca,
        kmPorLitroTexto,
      });
      if (!r.sucesso) {
        aoAviso(r.erro || "Não foi possível salvar o motoboy.");
        return;
      }
      limparFormulario();
      await aoRecarregar();
    } catch {
      aoAviso("Erro ao salvar o motoboy.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleDesativar(id: string) {
    setSalvando(true);
    aoAviso("");
    try {
      const r = await desativarMotoboyAction(id);
      if (!r.sucesso) {
        aoAviso(r.erro || "Não foi possível remover o motoboy.");
        return;
      }
      if (editandoId === id) limparFormulario();
      await aoRecarregar();
    } catch {
      aoAviso("Erro ao remover o motoboy.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="nao-imprimir rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#1f1c17]">
            <Motorbike size={18} className="text-[#7c5c1e]" />
            Motoboys, motos e combustível
          </h2>
          <p className="text-xs text-[#6a604e]">
            Cadastre o consumo (km/L) de cada moto e o preço da gasolina do dia para calcular o custo de cada rota.
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-[#dfd5c0] bg-white px-3 py-1.5 text-xs font-bold text-[#4d4435]">
          <Fuel size={15} className="text-[#7c5c1e]" />
          <span>Gasolina do dia (R$/L)</span>
          <input
            value={precoGasolinaTexto}
            onChange={(e) => aoMudarPrecoGasolina(e.target.value)}
            placeholder="6,19"
            className="w-20 rounded-lg border border-[#dfd5c0] px-2 py-1 text-xs font-bold text-[#1f1c17]"
          />
        </label>
      </div>

      <form onSubmit={handleSalvar} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Nome do motoboy *"
          required
          className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs"
        />
        <input
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          placeholder="WhatsApp"
          className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs"
        />
        <input
          value={endereco}
          onChange={(e) => setEndereco(e.target.value)}
          placeholder="Endereço do motoboy"
          className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs sm:col-span-2"
        />
        <input
          value={motoMarca}
          onChange={(e) => setMotoMarca(e.target.value)}
          placeholder="Marca (ex.: Honda)"
          className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs"
        />
        <input
          value={motoModelo}
          onChange={(e) => setMotoModelo(e.target.value)}
          placeholder="Modelo (ex.: CG 160 Fan)"
          className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs"
        />
        <input
          value={motoPlaca}
          onChange={(e) => setMotoPlaca(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8))}
          placeholder="Placa (ex.: ABC-1D23)"
          className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs uppercase"
        />
        <div className="flex gap-2">
          <input
            value={kmPorLitroTexto}
            onChange={(e) => setKmPorLitroTexto(e.target.value)}
            placeholder="km/L (ex.: 35,0)"
            title="Quantos km a moto faz por litro"
            className="min-w-0 flex-1 rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={salvando}
            className="shrink-0 rounded-lg bg-[#7c5c1e] px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {editandoId ? "Atualizar" : "Salvar"}
          </button>
          {editandoId && (
            <button
              type="button"
              onClick={limparFormulario}
              className="shrink-0 rounded-lg border border-[#dfd5c0] bg-white px-2.5 py-2 text-xs font-bold text-[#4d4435] cursor-pointer"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      {motoboys.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {motoboys.map((m) => (
            <div
              key={m.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-[#e6decb] bg-white p-3"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="truncate text-sm font-bold text-[#1f1c17]">{m.nome}</p>
                <p className="truncate text-xs text-[#4d4435]">
                  {[m.motoMarca, m.motoModelo, m.motoPlaca].filter(Boolean).join(" · ") || "Moto não informada"}
                </p>
                <p className="text-xs font-semibold text-[#7c5c1e]">
                  Consumo: {formatarDecimos(m.kmPorLitroDecimos)} km/L
                  {m.telefone ? ` · ${m.telefone}` : ""}
                </p>
                {m.endereco && <p className="truncate text-[11px] text-[#6a604e]">{m.endereco}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => preencherEdicao(m)}
                  title="Editar motoboy"
                  className="rounded-lg border border-[#e0d5bd] bg-[#faf6ed] p-1.5 text-[#5c451c] cursor-pointer"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDesativar(m.id)}
                  title="Remover motoboy"
                  className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
