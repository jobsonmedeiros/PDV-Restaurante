"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePdvController } from "@/presentation/hooks/usePdvController";
import { ModalPinGerente } from "@/presentation/components/ModalPinGerente";
import { CatalogoPdv } from "@/presentation/components/CatalogoPdv";
import { FechamentoPdv } from "@/presentation/components/FechamentoPdv";

export default function PaginaPDV() {
  const router = useRouter();
  const pdv = usePdvController();
  const [pinLogin, setPinLogin] = useState("");
  const [erroLogin, setErroLogin] = useState("");
  const [novoTotalMesasInput, setNovoTotalMesasInput] = useState(
    String(pdv.totalMesas),
  );

  useEffect(() => {
    if (!pdv.verificandoSessao && !pdv.operadorLogado) {
      router.push("/login");
    }
  }, [pdv.verificandoSessao, pdv.operadorLogado, router]);

  const mesasValidas = useMemo(
    () => Array.from({ length: pdv.totalMesas }, (_, i) => i + 1),
    [pdv.totalMesas],
  );

  if (pdv.verificandoSessao || !pdv.operadorLogado) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
        Verificando acesso...
      </div>
    );
  }

  const modoSalaoAtivo = pdv.modoOperacao === "PEDIDOS_SALAO";
  return (
    <div className="h-screen overflow-hidden bg-slate-100 p-2.5 flex flex-col gap-2">
      <ModalPinGerente
        aberto={pdv.modalPin.aberto}
        titulo={pdv.modalPin.titulo}
        descricao={pdv.modalPin.descricao}
        mensagemErro={pdv.modalPin.erro}
        aoConfirmar={(pin) =>
          pdv.modalPin.acaoPendente && pdv.modalPin.acaoPendente(pin)
        }
        aoCancelar={pdv.fecharModalPin}
      />

      <header className="bg-white rounded-xl shadow p-2.5 flex flex-wrap justify-between items-center gap-2 shrink-0">
        <div>
          <h1 className="font-black text-slate-900 text-base">
            Frente de Caixa (PDV)
          </h1>
          <p className="text-[11px] text-slate-500">
            Operador:{" "}
            <strong className="text-slate-800">
              {pdv.operadorLogado.nome}
            </strong>{" "}
            • Modo:{" "}
            <strong className="text-slate-800">
              {modoSalaoAtivo
                ? "Pedidos Direto do Salão"
                : "Comanda de Papel (Digitação no Caixa)"}
            </strong>{" "}
            • Mesas: 1 a {pdv.totalMesas}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => router.push("/caixa")}
            className="bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
          >
            Turno / Gaveta
          </button>
          <button
            type="button"
            onClick={() => router.push("/relatorios")}
            className="bg-indigo-700 hover:bg-indigo-800 text-white px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
          >
            Relatórios
          </button>

          <button
            type="button"
            onClick={() => router.push("/produtos")}
            className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
          >
            Cardápio
          </button>

          <button
            type="button"
            onClick={pdv.solicitarAlteracaoModo}
            className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            Alterar Modo (Gerente)
          </button>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border">
            <input
              type="number"
              min={1}
              max={500}
              value={novoTotalMesasInput}
              onChange={(e) => setNovoTotalMesasInput(e.target.value)}
              className="w-12 rounded border bg-white px-1 py-0.5 text-xs font-bold text-center"
            />
            <button
              type="button"
              onClick={() =>
                pdv.solicitarEdicaoTotalMesas(parseInt(novoTotalMesasInput, 10))
              }
              className="bg-slate-700 text-white px-2 py-0.5 rounded text-xs font-bold cursor-pointer"
            >
              Salvar Mesas
            </button>
          </div>

          <button
            type="button"
            onClick={pdv.encerrarSessaoOperador}
            className="bg-red-100 hover:bg-red-200 text-red-900 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            Sair
          </button>
        </div>
      </header>

      {pdv.avisoTela && (
        <div
          className={`p-2 rounded-xl text-xs font-bold flex justify-between items-center shrink-0 ${
            pdv.avisoTela.tipo === "erro"
              ? "bg-red-100 text-red-900 border border-red-300"
              : "bg-emerald-100 text-emerald-900 border border-emerald-300"
          }`}
        >
          <span>{pdv.avisoTela.texto}</span>
          <button
            type="button"
            onClick={() => pdv.setAvisoTela(null)}
            className="underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 flex-1 min-h-0">
        {modoSalaoAtivo && (
          <div className="lg:col-span-3 bg-white rounded-xl shadow p-3 space-y-2 overflow-y-auto">
            <h2 className="font-bold text-sm border-b pb-1">Comandas Ativas</h2>
            {pdv.comandasSalao.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pdv.setComandaSalaoId(c.id)}
                className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                  c.id === pdv.comandaSalaoId
                    ? "bg-emerald-50 border-emerald-500 font-bold"
                    : ""
                }`}
              >
                Mesa {c.numeroMesa} — {c.nomeCliente} (#{c.numeroComanda})
              </button>
            ))}
          </div>
        )}

        <CatalogoPdv
          categorias={pdv.categorias}
          produtos={pdv.produtos}
          modoSalaoAtivo={modoSalaoAtivo}
          aoAdicionarCategoria={pdv.adicionarCategoria}
          aoAdicionarProduto={pdv.adicionarProduto}
          aoSelecionarItem={pdv.adicionarItemComanda}
        />

        <FechamentoPdv
          totalRecebidoDinheiroCentavos={pdv.totalRecebidoDinheiroCentavos}
          totalDevolvidoDinheiroCentavos={pdv.totalDevolvidoDinheiroCentavos}
          modoPapelAtivo={!modoSalaoAtivo}
          numeroComandaPapel={pdv.numeroComandaPapel}
          setNumeroComandaPapel={pdv.setNumeroComandaPapel}
          mesaPapelSelecionada={pdv.mesaPapelSelecionada}
          setMesaPapelSelecionada={pdv.setMesaPapelSelecionada}
          mesasValidas={mesasValidas}
          comandaAtiva={pdv.comandaAtiva}
          totalContaCentavos={pdv.totalContaCentavos}
          saldoRestanteCentavos={pdv.saldoRestanteCentavos}
          liquidoNotasCentavos={pdv.liquidoNotasCentavos}
          trocoCentavos={pdv.trocoCentavos}
          pagamentos={pdv.pagamentos}
          setPagamentos={pdv.setPagamentos}
          movimentacoesNotas={pdv.movimentacoesNotas}
          setMovimentacoesNotas={pdv.setMovimentacoesNotas}
          aoRemoverItem={pdv.solicitarRemocaoItem}
          aoRegistrarPagamento={pdv.registrarPagamento}
          aoRegistrarNota={pdv.registrarNota}
          aoEditarNota={pdv.editarNota}
          aoFinalizar={pdv.finalizarAtendimento}
        />
      </div>
    </div>
  );
}
