"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { obterSessaoAtualAction, SessaoOperador } from "@/actions/autenticacao";
import {
  obterResumoTurnoAction,
  abrirTurnoAction,
  registrarMovimentacaoCaixaAction,
  alternarDisponibilidadeProdutoAction,
  fecharTurnoAction,
  ResumoTurno,
} from "@/actions/turno";

export default function PaginaTurnoCaixa() {
  const router = useRouter();
  const [sessao, setSessao] = useState<SessaoOperador | null>(null);
  const [resumo, setResumo] = useState<ResumoTurno | null>(null);
  const [valorInput, setValorInput] = useState("");
  const [motivoInput, setMotivoInput] = useState("");
  const [valorFechamento, setValorFechamento] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);

  const carregarDados = useCallback(async () => {
    const user = await obterSessaoAtualAction();
    if (!user || (user.perfil !== "CAIXA" && user.perfil !== "GERENTE")) {
      router.push("/login");
      return;
    }
    setSessao(user);
    const dados = await obterResumoTurnoAction();
    setResumo(dados);
  }, [router]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  async function handleAbrirTurno(e: React.FormEvent) {
    e.preventDefault();
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(valorInput || "0");
    const res = await abrirTurnoAction(centavos);
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao abrir turno." });
      return;
    }
    setValorInput("");
    setAviso({ tipo: "sucesso", texto: "Turno de caixa aberto com sucesso!" });
    carregarDados();
  }

  async function handleMovimentacao(tipo: "REFORCO" | "SANGRIA") {
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(valorInput);
    const res = await registrarMovimentacaoCaixaAction(tipo, centavos, motivoInput);
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro na movimentação." });
      return;
    }
    setValorInput("");
    setMotivoInput("");
    setAviso({ tipo: "sucesso", texto: `${tipo === "REFORCO" ? "Reforço" : "Sangria"} registrado(a)!` });
    carregarDados();
  }

  async function handleFecharTurno() {
    if (!valorFechamento.trim()) {
      setAviso({ tipo: "erro", texto: "Informe o valor total contado na gaveta antes de fechar o turno." });
      return;
    }
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(valorFechamento);
    const res = await fecharTurnoAction(centavos);
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao fechar turno." });
      return;
    }
    const diff = res.diferencaCentavos || 0;
    setValorFechamento("");
    setAviso({
      tipo: "sucesso",
      texto: `Turno fechado! Diferença de caixa: ${CalculadoraFinanceira.formatarMoedaBRL(diff)}`,
    });
    carregarDados();
  }


  if (!sessao || !resumo) {
    return <div className="p-6 text-sm font-bold text-slate-600">Carregando turno do caixa...</div>;
  }
  return (
    <div className="min-h-screen bg-slate-100 p-4 space-y-4">
      <header className="bg-white rounded-xl shadow p-3 flex justify-between items-center">
        <div>
          <h1 className="text-lg font-black text-slate-900">Controle de Turno e Gaveta</h1>
          <p className="text-xs text-slate-500">Operador: <strong>{sessao.nome}</strong> ({sessao.perfil})</p>
        </div>
        <button
          type="button"
          onClick={() => router.push("/pdv")}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer"
        >
          Ir para Frente de Caixa (PDV)
        </button>
      </header>

      {aviso && (
        <div className={`p-3 rounded-xl text-xs font-bold flex justify-between ${aviso.tipo === "erro" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>
          <span>{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} className="underline cursor-pointer">Fechar</button>
        </div>
      )}

      {!resumo.turno ? (
        <form onSubmit={handleAbrirTurno} className="bg-white rounded-xl shadow p-6 max-w-md space-y-4">
          <h2 className="font-black text-base text-slate-900">Abrir Novo Turno de Caixa</h2>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Fundo de Troco Inicial (R$)</label>
            <input type="text" placeholder="Ex: 150,00" value={valorInput} onChange={(e) => setValorInput(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-base font-bold" />
          </div>
          <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-2.5 rounded-lg text-sm cursor-pointer">
            Abrir Turno Agora
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white rounded-xl shadow p-4 space-y-4">
            <h2 className="font-black text-sm border-b pb-2">Resumo Financeiro do Turno #{resumo.turno.id}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="bg-slate-50 p-2.5 rounded border"><span className="text-slate-500 block">Fundo Inicial</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(resumo.turno.saldoInicialCentavos)}</strong></div>
              <div className="bg-emerald-50 p-2.5 rounded border border-emerald-200"><span className="text-emerald-700 block">Vendas Dinheiro</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(resumo.totalVendasDinheiroCentavos)}</strong></div>
              <div className="bg-blue-50 p-2.5 rounded border border-blue-200"><span className="text-blue-700 block">Reforços (+)</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(resumo.totalReforcosCentavos)}</strong></div>
              <div className="bg-amber-50 p-2.5 rounded border border-amber-200"><span className="text-amber-800 block">Sangrias (-)</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(resumo.totalSangriasCentavos)}</strong></div>
              <div className="bg-red-50 p-2.5 rounded border border-red-200"><span className="text-red-700 block">Devoluções (-)</span><strong>{CalculadoraFinanceira.formatarMoedaBRL(resumo.totalDevolucoesCentavos)}</strong></div>
              <div className="bg-slate-900 text-white p-2.5 rounded"><span className="text-slate-300 block">Esperado na Gaveta</span><strong className="text-base">{CalculadoraFinanceira.formatarMoedaBRL(resumo.dinheiroEsperadoCentavos)}</strong></div>
            </div>

            <div className="border-t pt-3 space-y-2">
              <h3 className="font-bold text-xs text-slate-700">Registrar Reforço ou Sangria</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" placeholder="Valor R$" value={valorInput} onChange={(e) => setValorInput(e.target.value)} className="border rounded px-2.5 py-1.5 text-xs font-bold" />
                <input type="text" placeholder="Motivo obrigatório" value={motivoInput} onChange={(e) => setMotivoInput(e.target.value)} className="sm:col-span-2 border rounded px-2.5 py-1.5 text-xs" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => handleMovimentacao("REFORCO")} className="bg-blue-600 text-white px-3 py-1.5 rounded text-xs font-bold cursor-pointer">+ Registrar Reforço</button>
                <button type="button" onClick={() => handleMovimentacao("SANGRIA")} className="bg-amber-600 text-white px-3 py-1.5 rounded text-xs font-bold cursor-pointer">- Registrar Sangria</button>
              </div>
            </div>

            <div className="border-t pt-3 space-y-2">
              <h3 className="font-bold text-xs text-red-700">Encerrar e Conferir Turno</h3>
              <div className="flex gap-2">
                <input type="text" placeholder="Dinheiro contado na gaveta (R$)" value={valorFechamento} onChange={(e) => setValorFechamento(e.target.value)} className="flex-1 border rounded px-2.5 py-1.5 text-xs font-bold" />
                <button type="button" onClick={handleFecharTurno} className="bg-red-700 text-white px-4 py-1.5 rounded text-xs font-extrabold cursor-pointer">Fechar Turno</button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl shadow p-4 space-y-2">
            <h2 className="font-black text-sm border-b pb-2">Disponibilidade do Cardápio Hoje</h2>
            <div className="divide-y max-h-96 overflow-y-auto">
              {resumo.produtosDia.map((prod) => (
                <div key={prod.id} className="py-2 flex justify-between items-center text-xs">
                  <div>
                    <p className="font-bold">{prod.nome}</p>
                    <p className="text-slate-500">{CalculadoraFinanceira.formatarMoedaBRL(prod.precoCentavos)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await alternarDisponibilidadeProdutoAction(prod.id, !prod.disponivel);
                      carregarDados();
                    }}
                    className={`px-3 py-1 rounded-full font-extrabold text-[11px] cursor-pointer ${prod.disponivel ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}
                  >
                    {prod.disponivel ? "Disponível" : "Esgotado"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
