"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Wallet,
} from "lucide-react";
import {
  excluirConsumoEquipeAction,
  listarConsumoEquipeAction,
  quitarConsumoPessoaAction,
  registrarConsumoEquipeAction,
  type DadosConsumoEquipe,
  type FiltroStatusConsumo,
  type FormaAcertoEquipe,
} from "@/actions/consumoEquipe";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";

const DESCONTOS_RAPIDOS = [0, 10, 20, 30, 50];

function moeda(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function converterParaCentavos(texto: string): number {
  return CalculadoraFinanceira.converterTextoParaCentavos(texto);
}

function chavePessoa(nome: string): string {
  return nome.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

function rotuloForma(forma: FormaAcertoEquipe | null): string {
  if (forma === "DESCONTO_SALARIO") return "Desconto no pagamento";
  if (forma === "PIX") return "Pix";
  if (forma === "DINHEIRO") return "Dinheiro";
  return "";
}

export default function PaginaConsumoEquipe() {
  const [dados, setDados] = useState<DadosConsumoEquipe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [pessoaNome, setPessoaNome] = useState("");
  const [modoManual, setModoManual] = useState(false);
  const [buscaProduto, setBuscaProduto] = useState("");
  const [produtoId, setProdutoId] = useState<number | null>(null);
  const [descricaoManual, setDescricaoManual] = useState("");
  const [precoManualTexto, setPrecoManualTexto] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  const [descontoPercentual, setDescontoPercentual] = useState(0);
  const [observacao, setObservacao] = useState("");

  const [filtroStatus, setFiltroStatus] = useState<FiltroStatusConsumo>("ABERTO");
  const [filtroPessoa, setFiltroPessoa] = useState<string>("TODAS");
  const [quitandoPessoa, setQuitandoPessoa] = useState<string | null>(null);
  const [formaAcerto, setFormaAcerto] = useState<FormaAcertoEquipe>("DESCONTO_SALARIO");
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<string | null>(null);

  const carregar = useCallback(async (status: FiltroStatusConsumo = filtroStatus) => {
    setCarregando(true);
    try {
      const resposta = await listarConsumoEquipeAction(status);
      if (!resposta.sucesso) {
        setMensagem({ tipo: "erro", texto: resposta.erro });
        return;
      }
      setDados(resposta.dados);
    } catch (erro) {
      setMensagem({
        tipo: "erro",
        texto: erro instanceof Error ? erro.message : "Não foi possível carregar o consumo da equipe.",
      });
    } finally {
      setCarregando(false);
    }
  }, [filtroStatus]);

  useEffect(() => {
    void carregar(filtroStatus);
  }, [carregar, filtroStatus]);

  const produtosFiltrados = useMemo(() => {
    const termo = buscaProduto.trim().toLowerCase();
    const lista = dados?.produtos ?? [];
    if (!termo) return lista;
    return lista.filter((p) => p.nome.toLowerCase().includes(termo));
  }, [dados, buscaProduto]);

  const produtoSelecionado = useMemo(() => {
    if (modoManual || produtoId === null) return null;
    return dados?.produtos.find((p) => p.id === produtoId) ?? null;
  }, [dados, modoManual, produtoId]);

  const precoUnitarioPreview = modoManual
    ? converterParaCentavos(precoManualTexto)
    : (produtoSelecionado?.precoCentavos ?? 0);
  const brutoPreview = precoUnitarioPreview * quantidade;
  const descontoPreview = Math.round((brutoPreview * descontoPercentual) / 100);
  const totalPreview = Math.max(0, brutoPreview - descontoPreview);

  const resumosAbertos = useMemo(
    () => (dados?.resumos ?? []).filter((r) => r.totalAbertoCentavos > 0),
    [dados],
  );

  const registrosExibidos = useMemo(() => {
    const lista = dados?.registros ?? [];
    if (filtroPessoa === "TODAS") return lista;
    const alvo = chavePessoa(filtroPessoa);
    return lista.filter((r) => chavePessoa(r.pessoaNome) === alvo);
  }, [dados, filtroPessoa]);

  async function aoRegistrar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setMensagem(null);
    try {
      const resposta = await registrarConsumoEquipeAction({
        pessoaNome,
        produtoId: modoManual ? null : produtoId,
        descricaoManual,
        precoManualCentavos: converterParaCentavos(precoManualTexto),
        quantidade,
        descontoPercentual,
        observacao,
      });
      if (!resposta.sucesso) {
        setMensagem({ tipo: "erro", texto: resposta.erro });
        return;
      }
      setMensagem({ tipo: "ok", texto: "Consumo registrado com sucesso." });
      setQuantidade(1);
      setDescontoPercentual(0);
      setObservacao("");
      setProdutoId(null);
      setDescricaoManual("");
      setPrecoManualTexto("");
      await carregar(filtroStatus);
    } catch (erro) {
      setMensagem({
        tipo: "erro",
        texto: erro instanceof Error ? erro.message : "Erro ao registrar consumo.",
      });
    } finally {
      setSalvando(false);
    }
  }

  async function aoQuitar(nome: string) {
    if (salvando) return;
    setSalvando(true);
    setMensagem(null);
    try {
      const resposta = await quitarConsumoPessoaAction(nome, formaAcerto);
      if (!resposta.sucesso) {
        setMensagem({ tipo: "erro", texto: resposta.erro });
        return;
      }
      setQuitandoPessoa(null);
      setMensagem({ tipo: "ok", texto: `Conta de ${nome} marcada como paga.` });
      await carregar(filtroStatus);
    } catch (erro) {
      setMensagem({
        tipo: "erro",
        texto: erro instanceof Error ? erro.message : "Erro ao quitar conta.",
      });
    } finally {
      setSalvando(false);
    }
  }

  async function aoExcluir(id: string) {
    if (salvando) return;
    setSalvando(true);
    setMensagem(null);
    try {
      const resposta = await excluirConsumoEquipeAction(id);
      if (!resposta.sucesso) {
        setMensagem({ tipo: "erro", texto: resposta.erro });
        return;
      }
      setConfirmandoExclusaoId(null);
      setMensagem({ tipo: "ok", texto: "Lançamento excluído." });
      await carregar(filtroStatus);
    } catch (erro) {
      setMensagem({
        tipo: "erro",
        texto: erro instanceof Error ? erro.message : "Erro ao excluir lançamento.",
      });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 18px 48px", display: "flex", flexDirection: "column", gap: 18 }}>
      <header style={{ background: "#141311", color: "#fff", borderRadius: 20, padding: "20px 24px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900, letterSpacing: "-0.02em" }}>Consumo da Equipe</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#d6d3cb" }}>
            Controle itens por fora (cerveja, picolé, refri) com desconto na hora — separado do caixa.
          </p>
        </div>
        <Link href="/pdv" style={{ background: "#f2dfaa", color: "#1d1a14", borderRadius: 999, padding: "10px 18px", fontWeight: 800, fontSize: 13, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ArrowLeft size={16} /> Voltar ao Caixa
        </Link>
      </header>

      {mensagem && (
        <div role="status" style={{ padding: "12px 16px", borderRadius: 14, fontWeight: 700, fontSize: 13, background: mensagem.tipo === "ok" ? "#e9f7ef" : "#fdecec", color: mensagem.tipo === "ok" ? "#166534" : "#991b1b", border: `1px solid ${mensagem.tipo === "ok" ? "#bbf7d0" : "#fecaca"}` }}>
          {mensagem.texto}
        </div>
      )}

      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
        <div style={{ background: "#fff", borderRadius: 18, padding: 18, border: "1px solid #e7e1d6", borderBottom: "4px solid #b58d33" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#6b5d3b", fontSize: 13, fontWeight: 700 }}><Wallet size={17} /> Total em aberto</div>
          <div style={{ marginTop: 8, fontSize: 28, fontWeight: 900, color: "#181512" }}>{moeda(dados?.totalGeralAbertoCentavos ?? 0)}</div>
        </div>
        <div style={{ background: "#fff", borderRadius: 18, padding: 18, border: "1px solid #e7e1d6", borderBottom: "4px solid #2563eb" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#1e40af", fontSize: 13, fontWeight: 700 }}><UserCheck size={17} /> Pessoas em aberto</div>
          <div style={{ marginTop: 8, fontSize: 28, fontWeight: 900, color: "#1e3a8a" }}>{resumosAbertos.length}</div>
        </div>
        <div style={{ background: "#fff", borderRadius: 18, padding: 18, border: "1px solid #e7e1d6", borderBottom: "4px solid #16a34a" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#166534", fontSize: 13, fontWeight: 700 }}><CheckCircle2 size={17} /> Itens em aberto</div>
          <div style={{ marginTop: 8, fontSize: 28, fontWeight: 900, color: "#14532d" }}>{dados?.totalItensAbertos ?? 0}</div>
        </div>
      </section>

      <section style={{ background: "#fff", borderRadius: 20, padding: 20, border: "1px solid #e7e1d6" }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 900, color: "#181512" }}>Novo lançamento</h2>
        <form onSubmit={aoRegistrar} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#57534e", marginBottom: 6 }}>Pessoa</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {(dados?.pessoasSugeridas ?? []).map((nome) => (
                <button key={nome} type="button" onClick={() => setPessoaNome(nome)} style={{ padding: "7px 14px", borderRadius: 999, border: pessoaNome === nome ? "2px solid #8a691e" : "1px solid #d6d3cb", background: pessoaNome === nome ? "#f7ecd0" : "#faf9f6", color: "#1f1b15", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                  {nome}
                </button>
              ))}
            </div>
            <input type="text" placeholder="Ou digite o nome (ex.: Churrasqueiro)" value={pessoaNome} onChange={(e) => setPessoaNome(e.target.value)} style={{ width: "100%", maxWidth: 360, padding: "10px 12px", borderRadius: 10, border: "1px solid #d6d3cb", fontSize: 14 }} />
          </div>

          <div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 800, color: "#57534e" }}>Item consumido</label>
              <button type="button" onClick={() => setModoManual((v) => !v)} style={{ background: "transparent", border: "none", color: "#8a691e", fontWeight: 800, fontSize: 12, cursor: "pointer", textDecoration: "underline" }}>
                {modoManual ? "Escolher do cardápio" : "Digitar item manualmente"}
              </button>
            </div>

            {modoManual ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <input type="text" placeholder="Nome do item (ex.: Picolé)" value={descricaoManual} onChange={(e) => setDescricaoManual(e.target.value)} style={{ flex: "1 1 220px", padding: "10px 12px", borderRadius: 10, border: "1px solid #d6d3cb", fontSize: 14 }} />
                <input type="text" inputMode="decimal" placeholder="Preço (ex.: 5,00)" value={precoManualTexto} onChange={(e) => setPrecoManualTexto(e.target.value)} style={{ width: 160, padding: "10px 12px", borderRadius: 10, border: "1px solid #d6d3cb", fontSize: 14 }} />
              </div>
            ) : (
              <div>
                <div style={{ position: "relative", marginBottom: 8, maxWidth: 360 }}>
                  <Search size={15} style={{ position: "absolute", left: 10, top: 12, color: "#78716c" }} />
                  <input type="text" placeholder="Buscar produto..." value={buscaProduto} onChange={(e) => setBuscaProduto(e.target.value)} style={{ width: "100%", padding: "9px 12px 9px 32px", borderRadius: 10, border: "1px solid #d6d3cb", fontSize: 13 }} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, maxHeight: 160, overflowY: "auto", padding: 2 }}>
                  {produtosFiltrados.map((p) => {
                    const ativo = produtoId === p.id;
                    return (
                      <button key={p.id} type="button" onClick={() => setProdutoId(p.id)} style={{ padding: "8px 12px", borderRadius: 12, border: ativo ? "2px solid #8a691e" : "1px solid #e5e0d5", background: ativo ? "#f7ecd0" : "#faf9f6", color: "#1c1917", fontSize: 13, fontWeight: ativo ? 800 : 600, cursor: "pointer", display: "inline-flex", gap: 6, alignItems: "center" }}>
                        <span>{p.nome}</span>
                        <span style={{ color: "#7c5e1a", fontWeight: 800 }}>{moeda(p.precoCentavos)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-end" }}>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#57534e", marginBottom: 6 }}>Quantidade</label>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#faf9f6", border: "1px solid #d6d3cb", borderRadius: 10, padding: 4 }}>
                <button type="button" aria-label="Diminuir" onClick={() => setQuantidade((q) => Math.max(1, q - 1))} style={{ width: 32, height: 32, borderRadius: 8, border: "none", background: "#ede7da", cursor: "pointer", display: "grid", placeItems: "center" }}><Minus size={15} /></button>
                <span style={{ minWidth: 28, textAlign: "center", fontWeight: 900, fontSize: 15 }}>{quantidade}</span>
                <button type="button" aria-label="Aumentar" onClick={() => setQuantidade((q) => Math.min(99, q + 1))} style={{ width: 32, height: 32, borderRadius: 8, border: "none", background: "#ede7da", cursor: "pointer", display: "grid", placeItems: "center" }}><Plus size={15} /></button>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#57534e", marginBottom: 6 }}>Desconto na hora (%)</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                {DESCONTOS_RAPIDOS.map((pct) => (
                  <button key={pct} type="button" onClick={() => setDescontoPercentual(pct)} style={{ padding: "7px 11px", borderRadius: 999, border: descontoPercentual === pct ? "2px solid #166534" : "1px solid #d6d3cb", background: descontoPercentual === pct ? "#dcfce7" : "#faf9f6", color: descontoPercentual === pct ? "#166534" : "#1c1917", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>
                    {pct}%
                  </button>
                ))}
                <input type="number" min={0} max={100} value={descontoPercentual} onChange={(e) => setDescontoPercentual(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} style={{ width: 68, padding: "7px 8px", borderRadius: 9, border: "1px solid #d6d3cb", fontWeight: 800, textAlign: "center", fontSize: 13 }} />
              </div>
            </div>

            <div style={{ flex: "1 1 200px" }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#57534e", marginBottom: 6 }}>Observação (opcional)</label>
              <input type="text" placeholder="Ex.: pós-expediente" value={observacao} onChange={(e) => setObservacao(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 10, border: "1px solid #d6d3cb", fontSize: 13 }} />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, background: "#faf8f2", border: "1px solid #e7dec7", borderRadius: 14, padding: "12px 16px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 13, color: "#57534e" }}>
              <span>Preço cheio: <strong style={{ color: "#1c1917" }}>{moeda(brutoPreview)}</strong></span>
              <span>Desconto ({descontoPercentual}%): <strong style={{ color: "#166534" }}>- {moeda(descontoPreview)}</strong></span>
              <span style={{ fontSize: 15 }}>Valor final: <strong style={{ color: "#8a691e" }}>{moeda(totalPreview)}</strong></span>
            </div>
            <button disabled={salvando} type="submit" style={{ background: "#8a691e", color: "#fff", border: "none", borderRadius: 12, padding: "11px 22px", fontWeight: 800, fontSize: 14, cursor: salvando ? "wait" : "pointer" }}>
              {salvando ? "Salvando..." : "Registrar consumo"}
            </button>
          </div>
        </form>
      </section>

      {resumosAbertos.length > 0 && (
        <section style={{ background: "#fff", borderRadius: 20, padding: 20, border: "1px solid #e7e1d6" }}>
          <h2 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 900, color: "#181512" }}>Em aberto por pessoa</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 12 }}>
            {resumosAbertos.map((r) => (
              <div key={r.pessoaNome} style={{ border: "1px solid #e7e1d6", borderRadius: 16, padding: 14, background: "#faf9f6", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <strong style={{ fontSize: 16, color: "#1c1917" }}>{r.pessoaNome}</strong>
                  <span style={{ fontSize: 18, fontWeight: 900, color: "#8a691e" }}>{moeda(r.totalAbertoCentavos)}</span>
                </div>
                <div style={{ fontSize: 12, color: "#78716c" }}>{r.itensAbertos} {r.itensAbertos === 1 ? "item" : "itens"} em aberto</div>

                {quitandoPessoa === r.pessoaNome ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 6, borderTop: "1px dashed #d6d3cb" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {(["DESCONTO_SALARIO", "PIX", "DINHEIRO"] as FormaAcertoEquipe[]).map((f) => (
                        <button key={f} type="button" onClick={() => setFormaAcerto(f)} style={{ padding: "6px 10px", borderRadius: 8, border: formaAcerto === f ? "2px solid #166534" : "1px solid #d6d3cb", background: formaAcerto === f ? "#dcfce7" : "#fff", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>
                          {rotuloForma(f)}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" disabled={salvando} onClick={() => aoQuitar(r.pessoaNome)} style={{ flex: 1, background: "#166534", color: "#fff", border: "none", borderRadius: 9, padding: "8px 10px", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>
                        Confirmar quitação
                      </button>
                      <button type="button" onClick={() => setQuitandoPessoa(null)} style={{ background: "#e7e5e4", color: "#1c1917", border: "none", borderRadius: 9, padding: "8px 12px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setQuitandoPessoa(r.pessoaNome)} style={{ background: "#181512", color: "#f2dfaa", border: "none", borderRadius: 10, padding: "8px 12px", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>
                    Quitar conta do mês
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section style={{ background: "#fff", borderRadius: 20, padding: 20, border: "1px solid #e7e1d6" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "#181512" }}>Extrato</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {(["ABERTO", "PAGO", "TODOS"] as FiltroStatusConsumo[]).map((st) => (
              <button key={st} type="button" onClick={() => setFiltroStatus(st)} style={{ padding: "6px 12px", borderRadius: 999, border: filtroStatus === st ? "2px solid #8a691e" : "1px solid #d6d3cb", background: filtroStatus === st ? "#f7ecd0" : "#faf9f6", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>
                {st === "ABERTO" ? "Em aberto" : st === "PAGO" ? "Pagos" : "Todos"}
              </button>
            ))}
          </div>
        </div>

        {(dados?.pessoasSugeridas?.length ?? 0) > 1 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
            <button type="button" onClick={() => setFiltroPessoa("TODAS")} style={{ padding: "5px 10px", borderRadius: 999, border: filtroPessoa === "TODAS" ? "2px solid #181512" : "1px solid #d6d3cb", background: filtroPessoa === "TODAS" ? "#ede9e0" : "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Todas</button>
            {(dados?.pessoasSugeridas ?? []).map((p) => (
              <button key={p} type="button" onClick={() => setFiltroPessoa(p)} style={{ padding: "5px 10px", borderRadius: 999, border: filtroPessoa === p ? "2px solid #181512" : "1px solid #d6d3cb", background: filtroPessoa === p ? "#ede9e0" : "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{p}</button>
            ))}
          </div>
        )}

        {carregando ? (
          <p style={{ color: "#78716c", fontSize: 14 }}>Carregando lançamentos...</p>
        ) : registrosExibidos.length === 0 ? (
          <p style={{ color: "#78716c", fontSize: 14 }}>Nenhum lançamento encontrado neste filtro.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {registrosExibidos.map((item) => (
              <div key={item.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, border: "1px solid #eeeae1", borderRadius: 12, padding: "10px 14px", background: item.status === "PAGO" ? "#f8faf9" : "#fff" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 14, color: "#1c1917" }}>{item.pessoaNome}</strong>
                    <span style={{ fontSize: 13, color: "#44403c" }}>{item.quantidade}× {item.descricaoItem}</span>
                    {item.descontoPercentual > 0 && (
                      <span style={{ fontSize: 11, fontWeight: 800, color: "#166534", background: "#dcfce7", padding: "2px 8px", borderRadius: 999 }}>-{item.descontoPercentual}%</span>
                    )}
                    <span style={{ fontSize: 11, fontWeight: 800, color: item.status === "PAGO" ? "#166534" : "#92400e", background: item.status === "PAGO" ? "#e9f7ef" : "#fef3c7", padding: "2px 8px", borderRadius: 999 }}>
                      {item.status === "PAGO" ? `Pago · ${rotuloForma(item.formaAcerto)}` : "Em aberto"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "#78716c" }}>
                    {formatarDataHora(item.criadoEm)}
                    {item.observacao ? ` · ${item.observacao}` : ""}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <strong style={{ fontSize: 15, color: "#181512" }}>{moeda(item.valorTotalCentavos)}</strong>
                  {item.status === "ABERTO" && (
                    confirmandoExclusaoId === item.id ? (
                      <div style={{ display: "flex", gap: 4 }}>
                        <button type="button" onClick={() => aoExcluir(item.id)} style={{ background: "#b91c1c", color: "#fff", border: "none", borderRadius: 8, padding: "5px 9px", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>Confirmar</button>
                        <button type="button" onClick={() => setConfirmandoExclusaoId(null)} style={{ background: "#e7e5e4", color: "#1c1917", border: "none", borderRadius: 8, padding: "5px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Não</button>
                      </div>
                    ) : (
                      <button type="button" aria-label="Excluir lançamento" onClick={() => setConfirmandoExclusaoId(item.id)} style={{ background: "transparent", border: "1px solid #e7e1d6", borderRadius: 8, padding: 6, color: "#991b1b", cursor: "pointer", display: "grid", placeItems: "center" }}>
                        <Trash2 size={14} />
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}