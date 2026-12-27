"use client";

import React, { useMemo, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { usePdvController } from "@/presentation/hooks/usePdvController";
import { ModalPinGerente } from "@/presentation/components/ModalPinGerente";
import { CatalogoPdv } from "@/presentation/components/CatalogoPdv";
import { CabecalhoPdv } from "@/presentation/components/CabecalhoPdv";
import { FechamentoPdv } from "@/presentation/components/FechamentoPdv";

export default function PaginaPDV() {
  const router = useRouter();
  const pdv = usePdvController();
  const [buscaComandaSalao, setBuscaComandaSalao] = useState("");
  useEffect(() => {
    if (!pdv.verificandoSessao && !pdv.operadorLogado) {
      router.push("/login");
    }
  }, [pdv.verificandoSessao, pdv.operadorLogado, router]);

  const mesasValidas = useMemo(
    () => Array.from({ length: pdv.totalMesas }, (_, i) => i + 1),
    [pdv.totalMesas],
  );
  const quantidadeItens = pdv.comandaAtiva
    ?.listarItens()
    .reduce((total, item) => total + item.quantidade, 0) ?? 0;
  const comandasSalaoVisiveis = useMemo(() => {
    const consulta = buscaComandaSalao.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return pdv.comandasSalao.filter(comanda =>
      `${comanda.nomeCliente} ${comanda.numeroMesa ?? ""} ${comanda.numeroComanda}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(consulta),
    );
  }, [pdv.comandasSalao, buscaComandaSalao]);
  const modoSalaoAtivo = pdv.modoOperacao === "PEDIDOS_SALAO";
  const alvoComanda = modoSalaoAtivo
    ? pdv.comandaAtiva
      ? `${pdv.comandaAtiva.numeroMesa ? `Mesa ${pdv.comandaAtiva.numeroMesa}` : "Balcão"} · ${pdv.comandaAtiva.nomeCliente}`
      : "Selecione uma comanda"
    : pdv.vendaBalcao ? "Venda de balcão" : pdv.numeroComandaPapel.trim()
      ? `Comanda ${pdv.numeroComandaPapel.trim()}`
      : "Informe o número da comanda";

  if (pdv.verificandoSessao || !pdv.operadorLogado) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
        Verificando acesso...
      </div>
    );
  }

  return (
    <div className="pagina-pdv" style={{ height: "auto", minHeight: "100vh", overflow: "visible" }}>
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

      <CabecalhoPdv operador={pdv.operadorLogado.nome} modoSalao={modoSalaoAtivo} totalMesas={pdv.totalMesas}
        aoAlterarModo={pdv.solicitarAlteracaoModo} aoSalvarMesas={pdv.solicitarEdicaoTotalMesas} />

      {pdv.avisoTela && (
        <div
          role={pdv.avisoTela.tipo === "erro" ? "alert" : "status"}
          className={`aviso-pdv p-2 rounded-xl text-xs font-bold flex justify-between items-center shrink-0 ${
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

      <div
        className={"grade-pdv " + (modoSalaoAtivo ? "com-salao" : "")}
        style={{ display: "flex", flexDirection: "column", gap: "0.75rem", height: "auto", overflow: "visible" }}
      >
        {modoSalaoAtivo && (
          <section className="comandas-selecao superficie" aria-labelledby="titulo-comandas-ativas">
            <div className="cabecalho-comandas-pdv">
              <div><h2 id="titulo-comandas-ativas">Pedido do salão</h2><p>Escolha a comanda que receberá os itens.</p></div>
              <label className="campo-busca busca-comanda-pdv"><Search size={19} /><input aria-label="Buscar comanda do salão" placeholder="Buscar por responsável, mesa ou código" value={buscaComandaSalao} onChange={evento => setBuscaComandaSalao(evento.target.value)} /></label>
            </div>
            <div className="lista-comandas-pdv">
            {comandasSalaoVisiveis.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pdv.setComandaSalaoId(c.id)}
                aria-pressed={c.id === pdv.comandaSalaoId}
                className={`comanda-opcao-pdv ${
                  c.id === pdv.comandaSalaoId
                    ? "selecionada"
                    : ""
                }`}
              >
                <span><strong>{c.numeroMesa ? `Mesa ${c.numeroMesa}` : "Balcão"} · {c.nomeCliente}</strong><small>Comanda {c.numeroComanda}</small></span>
                <small>{c.listarItens().reduce((total, item) => total + item.quantidade, 0)} itens</small>
              </button>
            ))}
            {!comandasSalaoVisiveis.length && <p className="vazio-comandas-pdv">{pdv.comandasSalao.length ? "Nenhuma comanda corresponde à busca." : "Nenhuma comanda aberta. Abra uma pelo Painel do salão."}</p>}
            </div>
          </section>
        )}

        <CatalogoPdv
          categorias={pdv.categorias}
          produtos={pdv.produtos}
          quantidadeItens={quantidadeItens}
          totalContaCentavos={pdv.totalContaCentavos}
          alvoComanda={alvoComanda}
          bloquearCatalogo={pdv.finalizando || pdv.finalizacaoIncerta || (modoSalaoAtivo && !pdv.comandaAtiva)}
          aoSelecionarItem={pdv.adicionarItemComanda}
        />

        <FechamentoPdv
          finalizando={pdv.finalizando}
          finalizacaoIncerta={pdv.finalizacaoIncerta}
          aoLimparConferencia={pdv.limparConferencia}
          totalRecebidoDinheiroCentavos={pdv.totalRecebidoDinheiroCentavos}
          totalDevolvidoDinheiroCentavos={pdv.totalDevolvidoDinheiroCentavos}
          modoPapelAtivo={!modoSalaoAtivo}
          vendaBalcao={pdv.vendaBalcao}
          aoAlterarVendaBalcao={pdv.alterarVendaBalcao}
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
          aoRemoverNota={pdv.removerNota}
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