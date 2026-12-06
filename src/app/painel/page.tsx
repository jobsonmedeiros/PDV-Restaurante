"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, MapPin, Plus, Search, ShoppingBag } from "lucide-react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { obterSessaoAtualAction, encerrarSessaoAction, SessaoOperador } from "@/actions/autenticacao";
import { obterDadosPdvAction } from "@/actions/pagamentos";
import { FeedNotificacoes } from "@/presentation/components/FeedNotificacoes";
import { ResumoItensComanda } from "@/presentation/components/ResumoItensComanda";
import {
  abrirComandaAction,
  lancarItemComandaAction,
  marcarItemEntregueAction,
  cancelarItemComandaAction,
  cancelarComandaVaziaAction,
  ComandaPainelResumo,
} from "@/actions/comandas";
import { ModalPinGerente } from "@/presentation/components/ModalPinGerente";

export default function PaginaPainelSalao() {
  const router = useRouter();
  const [sessao, setSessao] = useState<SessaoOperador | null>(null);
  const [comandas, setComandas] = useState<ComandaPainelResumo[]>([]);
  const [produtosDisponiveis, setProdutosDisponiveis] = useState<Array<{ id: number; nome: string; precoCentavos: number }>>([]);
  const [comandaSelecionadaId, setComandaSelecionadaId] = useState<number | null>(null);

  const [totalMesas, setTotalMesas] = useState(15);
  const [modoPapel, setModoPapel] = useState(false);
  const [busca, setBusca] = useState("");
  const [buscaProduto, setBuscaProduto] = useState("");
  const [buscaMesa, setBuscaMesa] = useState("");
  const [mesaNova, setMesaNova] = useState<number | null>(1);
  const [nomeClienteNovo, setNomeClienteNovo] = useState("");
  const [observacaoItem, setObservacaoItem] = useState("");
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [comandaParaCancelar, setComandaParaCancelar] = useState<number | null>(null);
  const [itemParaCancelar, setItemParaCancelar] = useState<number | null>(null);
  const [mostrarCancelados, setMostrarCancelados] = useState(false);
  const [erroPinModal, setErroPinModal] = useState<string | null>(null);

  const atualizarTudo = useCallback(async () => {
    try {
      const dados = await obterDadosPdvAction();
      setComandas(dados.comandasAbertas); setProdutosDisponiveis(dados.produtos); setTotalMesas(dados.totalMesas);
      setModoPapel(dados.modoOperacao === "COMANDA_PAPEL");
    } catch { setAviso({ tipo: "erro", texto: "Não foi possível atualizar. Confira a conexão e sua sessão." }); }
  }, []);
  useEffect(() => {
    let cancelado = false;
    let intervalo: ReturnType<typeof setInterval> | undefined;
    obterSessaoAtualAction().then(async usuario => {
      if (cancelado) return;
      if (!usuario) { router.push("/login"); return; }
      setSessao(usuario); await atualizarTudo();
      if (!cancelado) intervalo = setInterval(atualizarTudo, 3000);
    }).catch(() => setAviso({ tipo: "erro", texto: "Servidor indisponível." }));
    return () => { cancelado = true; if (intervalo) clearInterval(intervalo); };
  }, [router, atualizarTudo]);

  async function handleAbrirComanda(e: React.FormEvent) {
    e.preventDefault();
    const res = await abrirComandaAction({
      numeroMesa: mesaNova,
      nomeResponsavel: nomeClienteNovo,
    });
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao abrir comanda." });
      return;
    }
    setNomeClienteNovo("");
    setComandaSelecionadaId(res.comandaId || null);
    setAviso({ tipo: "sucesso", texto: `Comanda ${res.codigoDiario} aberta!` });
    atualizarTudo();
  }

  async function handleLancarItem(produtoId: number) {
    const alvoId = comandaSelecionadaId || comandas[0]?.id;
    if (!alvoId) {
      setAviso({ tipo: "erro", texto: "Abra ou selecione uma comanda primeiro." });
      return;
    }
    const res = await lancarItemComandaAction({
      comandaId: alvoId,
      produtoId,
      quantidade: 1,
      observacao: observacaoItem,
    });
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao lançar item." });
      return;
    }
    const produto = produtosDisponiveis.find(item => item.id === produtoId);
    const alvo = comandas.find(comanda => comanda.id === alvoId);
    const identificacaoAlvo = alvo
      ? `${alvo.numeroMesa ? `Mesa ${alvo.numeroMesa}` : "Balcão"} · ${alvo.nomeResponsavel}`
      : "comanda selecionada";
    setAviso({
      tipo: "sucesso",
      texto: `${produto?.nome ?? "Produto"} adicionado a ${identificacaoAlvo}.`,
    });
    setObservacaoItem("");
    await atualizarTudo();
  }

  async function handleCancelarItem(itemId: number, pinGerente?: string) {
    const res = await cancelarItemComandaAction(itemId, pinGerente);
    if (!res.sucesso && "exigePinGerente" in res && res.exigePinGerente) {
      setItemParaCancelar(itemId);
      setErroPinModal(pinGerente ? res.erro || "PIN inválido." : null);
      return;
    }
    if (!res.sucesso) {
      setItemParaCancelar(null);
      setErroPinModal(null);
      setAviso({ tipo: "erro", texto: res.erro || "Não foi possível cancelar." });
      await atualizarTudo();
      return;
    }
    setItemParaCancelar(null);
    setErroPinModal(null);
    setAviso({ tipo: "sucesso", texto: "Item cancelado. O histórico foi preservado." });
    await atualizarTudo();
  }

  const comandaAtiva = comandas.find((c) => c.id === comandaSelecionadaId) || comandas[0];
  const produtosFiltrados = useMemo(() => {
    const consulta = buscaProduto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return produtosDisponiveis.filter(produto =>
      produto.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(consulta),
    );
  }, [buscaProduto, produtosDisponiveis]);
  const mesasVisiveis = useMemo(() => {
    const consulta = buscaMesa.trim();
    return Array.from({ length: totalMesas }, (_, indice) => indice + 1)
      .filter(mesa => String(mesa).includes(consulta));
  }, [totalMesas, buscaMesa]);
  const itensAtivos = comandaAtiva?.itens.filter(item => !item.cancelado) ?? [];
  const quantidadeItens = itensAtivos.reduce((total, item) => total + item.quantidade, 0);

  if (!sessao) return <div className="p-6 text-sm font-bold">Carregando painel...</div>;

  return (
    <div className="p-4 space-y-4 painel-salao pagina-painel-salao">
      <ModalPinGerente
        aberto={itemParaCancelar !== null || comandaParaCancelar !== null}
        titulo={comandaParaCancelar ? "Cancelar comanda sem consumo" : "Autorizar cancelamento de item"}
        descricao="Digite o PIN do gerente para autorizar o cancelamento e preservar o histórico."
        mensagemErro={erroPinModal}
        aoConfirmar={async pin => {
          if (comandaParaCancelar !== null) {
            const resultado = await cancelarComandaVaziaAction(comandaParaCancelar, pin);
            if (!resultado.sucesso) { setErroPinModal(resultado.erro); return; }
            setComandaParaCancelar(null); setErroPinModal(null); await atualizarTudo();
          } else if (itemParaCancelar !== null) await handleCancelarItem(itemParaCancelar, pin);
        }}
        aoCancelar={() => {
          setItemParaCancelar(null); setComandaParaCancelar(null);
          setErroPinModal(null);
        }}
      />

      <header className="cabecalho-pagina cabecalho-salao">
        <div>
          <h1>Salão e cozinha</h1>
        </div>
        <div className="acoes-cabecalho">
          <span className="operador-pdv" title={`${sessao.nome} (${sessao.perfil})`}>Operador: {sessao.nome}</span>
          <span className="indicador-modo" title="Atualização automática a cada 3 segundos">{modoPapel ? "Comanda de Papel" : "Pedidos Direto do Salão"}</span>
          {(sessao.perfil === "CAIXA" || sessao.perfil === "GERENTE") && (
            <button type="button" onClick={() => router.push("/pdv")} className="botao-suave">
              Ir para Caixa (PDV)
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await encerrarSessaoAction();
              router.push("/login");
            }}
            className="botao-suave"
          >
            Sair
          </button>
        </div>
      </header>

      {aviso && (
        <div role={aviso.tipo === "erro" ? "alert" : "status"} className={`aviso-salao ${aviso.tipo === "erro" ? "erro" : "sucesso"}`}>
          <span>{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)}>Fechar</button>
        </div>
      )}

      {modoPapel && <p className="aviso-modo-papel">Comanda de Papel: os lançamentos são feitos no PDV. O salão será usado quando os tablets estiverem em operação.</p>}
      <div className="painel-grade-salao">
        <div className={"coluna-comandas" + (modoPapel ? " sem-abertura" : "")}>
          {!modoPapel && <form onSubmit={handleAbrirComanda} className="painel-cartao abrir-comanda">
            <div className="cabecalho-cartao-salao">
              <div><h2>Abrir comanda</h2><p>Escolha uma mesa e identifique o responsável.</p></div>
              <span className="mesa-escolhida"><MapPin size={15} />{mesaNova === null ? "Balcão" : `Mesa ${mesaNova}`}</span>
            </div>
            <div className="filtro-mesas-salao">
              {totalMesas > 20 && <label className="busca-salao"><Search size={17} /><input aria-label="Buscar número da mesa" inputMode="numeric" placeholder="Localizar mesa" value={buscaMesa} onChange={evento => setBuscaMesa(evento.target.value.replace(/\D/g, ""))} /></label>}
              <div className="grade-mesas-salao" role="group" aria-label="Escolha uma mesa">
              <button type="button" aria-pressed={mesaNova === null} onClick={() => setMesaNova(null)} className={mesaNova === null ? "selecionada" : ""}>
                Balcão
              </button>
              {mesasVisiveis.map((m) => (
                <button key={m} type="button" aria-pressed={mesaNova === m} onClick={() => setMesaNova(m)} className={mesaNova === m ? "selecionada" : ""}>
                  {m}
                </button>
              ))}
              </div>
            </div>
            <div className="linha-abertura-comanda">
              <label htmlFor="responsavel-nova-comanda">Responsável
                <input id="responsavel-nova-comanda" required type="text" placeholder="Nome do cliente" value={nomeClienteNovo} onChange={(e) => setNomeClienteNovo(e.target.value)} />
              </label>
              <button type="submit" className="botao-abrir-comanda">
                <Plus size={18} />Abrir
              </button>
            </div>
          </form>}

          <section className="painel-cartao painel-comandas-abertas">
            <div className="cabecalho-cartao-salao">
              <div><h2>Comandas abertas</h2><p>{comandas.length} em atendimento</p></div>
              <label className="busca-salao"><Search size={17} /><input aria-label="Buscar comanda" placeholder="Nome, mesa ou código" value={busca} onChange={e => setBusca(e.target.value)} /></label>
            </div>
            <div className="lista-comandas-salao">
              {comandas.filter(c => (c.codigoDiario + " " + c.numeroMesa + " " + c.nomeResponsavel).toLowerCase().includes(busca.toLowerCase())).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { setComandaSelecionadaId(c.id); setMostrarCancelados(false); }}
                  aria-pressed={comandaAtiva?.id === c.id}
                  className={`comanda-opcao ${comandaAtiva?.id === c.id ? "selecionada" : ""}`}
                >
                  <span className="resumo-comanda-salao">
                    <strong>
                      {c.numeroMesa ? `Mesa ${c.numeroMesa}` : "Balcão"} • {c.nomeResponsavel}
                    </strong>
                    <ResumoItensComanda itens={c.itens} />
                    <small>Código {c.codigoDiario}</small>
                  </span>
                  <strong className="valor-comanda-salao">
                    {CalculadoraFinanceira.formatarMoedaBRL(c.valorTotalCentavos)}
                  </strong>
                </button>
              ))}
              {!comandas.length && <p className="vazio-salao">Nenhuma comanda aberta.</p>}
              {comandas.length > 0 && !comandas.some(c => (c.codigoDiario + " " + c.numeroMesa + " " + c.nomeResponsavel).toLowerCase().includes(busca.toLowerCase())) && <p className="vazio-salao">Nenhuma comanda corresponde à busca.</p>}
            </div>
          </section>
        </div>

        <section className="painel-cartao painel-produtos-salao" aria-labelledby="titulo-lancar-produtos">
          <div className="cabecalho-cartao-salao">
            <div><h2 id="titulo-lancar-produtos">Adicionar produtos</h2><p>Toque em um produto para lançar.</p></div>
          </div>
          <a className="alvo-lancamento-salao" href="#itens-comanda-salao" aria-live="polite">
            <ShoppingBag size={18} />
            <span><small>Lançando em</small><strong>{comandaAtiva ? `${comandaAtiva.numeroMesa ? `Mesa ${comandaAtiva.numeroMesa}` : "Balcão"} · ${comandaAtiva.nomeResponsavel}` : "Selecione uma comanda"}</strong></span>
            <span className="contador-alvo">{quantidadeItens} {quantidadeItens === 1 ? "item" : "itens"}<small>{CalculadoraFinanceira.formatarMoedaBRL(comandaAtiva?.valorTotalCentavos ?? 0)}</small></span>
            <ChevronRight size={17} aria-hidden="true" />
          </a>
          <label className="busca-salao busca-produto-salao"><Search size={18} /><input aria-label="Buscar produto" placeholder="Buscar no cardápio" value={buscaProduto} onChange={evento => setBuscaProduto(evento.target.value)} /></label>
          <label className="observacao-salao">Observação do próximo item
            <input type="text" placeholder="Ex.: suco sem açúcar" value={observacaoItem} onChange={(e) => setObservacaoItem(e.target.value)} />
          </label>
          <div className="grade-lancamento-produtos">
            {produtosFiltrados.map((prod) => (
              <button
                key={prod.id}
                type="button"
                disabled={!comandaAtiva || modoPapel}
                onClick={() => handleLancarItem(prod.id)}
                className="produto-opcao-salao"
              >
                <span><strong>{prod.nome}</strong>
                <small>
                  {CalculadoraFinanceira.formatarMoedaBRL(prod.precoCentavos)}
                </small></span>
                <Plus size={18} />
              </button>
            ))}
            {!produtosFiltrados.length && <p className="vazio-salao">Nenhum produto encontrado.</p>}
          </div>
        </section>

        <section id="itens-comanda-salao" className="painel-cartao painel-itens-salao" aria-live="polite">
          <div className="cabecalho-cartao-salao">
            <div><h2>{comandaAtiva ? "Itens lançados" : "Pedido atual"}</h2><p>{comandaAtiva ? `${comandaAtiva.nomeResponsavel} · ${comandaAtiva.codigoDiario}` : "Selecione uma comanda para começar."}</p></div>
            <span className="contador-itens-salao">{quantidadeItens} {quantidadeItens === 1 ? "item" : "itens"}</span>
          </div>
          {comandaAtiva && comandaAtiva.itens.every(item => item.cancelado) && sessao.perfil !== "COZINHA" && <button type="button" className="cancelar-comanda-salao" onClick={() => { setComandaParaCancelar(comandaAtiva.id); setErroPinModal(null); }}>Cancelar comanda sem consumo</button>}
          {comandaAtiva?.itens.some(item => item.cancelado) && <button type="button" className="alternar-cancelados" aria-pressed={mostrarCancelados} onClick={() => setMostrarCancelados(!mostrarCancelados)}>{mostrarCancelados ? "Ocultar cancelados" : "Ver itens cancelados"}</button>}
          {comandaAtiva && (
            <div className="lista-itens-salao">
              {(mostrarCancelados ? comandaAtiva.itens : itensAtivos).map((item) => (
                <div key={item.id} className={`item-lancado-salao ${item.cancelado ? "cancelado" : ""}`}>
                  <div className="detalhe-item-salao">
                    <strong>{item.quantidade}× {item.nomeHistorico}</strong>
                    <span>{item.cancelado ? "Cancelado" : `Entregue ${item.quantidadeEntregue} de ${item.quantidade}`}</span>
                    {item.observacao && <small>Obs.: {item.observacao}</small>}
                    <small>Por {item.autorNome}</small>
                  </div>
                  {!item.cancelado && (
                    <div className="acoes-item-salao">
                      {!item.entregue && item.quantidade - item.quantidadeEntregue > 1 && <button type="button" onClick={async () => { const resultado = await marcarItemEntregueAction(item.id, 1); if (!resultado.sucesso) setAviso({ tipo: "erro", texto: resultado.erro }); await atualizarTudo(); }}>Entregar 1</button>}
                      {!item.entregue ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const resultado = await marcarItemEntregueAction(item.id);
                            if (!resultado.sucesso) setAviso({ tipo: "erro", texto: resultado.erro });
                            atualizarTudo();
                          }}
                        >
                          Entregar restante
                        </button>
                      ) : (
                        <span className="status-entregue">Entregue</span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancelarItem(item.id)}
                        className="acao-cancelar-item"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!comandaAtiva && <p className="vazio-salao">Selecione uma comanda para acompanhar os itens.</p>}
          {comandaAtiva && !itensAtivos.length && !mostrarCancelados && <p className="vazio-salao">Nenhum item ativo nesta comanda.</p>}
        </section>
      </div>
      <FeedNotificacoes />
    </div>
  );
}
