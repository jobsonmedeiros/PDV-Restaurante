"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  ShoppingBag,
  TrendingUp,
  RotateCcw,
  Banknote,
  QrCode,
  CreditCard,
  Calendar,
  ArrowLeft,
  Trophy,
  Receipt,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  BarChart3,
} from "lucide-react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import {
  obterRelatorioGerencialAction,
  RelatorioGerencialDados,
} from "@/actions/relatorios";

function formatarDataISO(data: Date) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export default function PaginaRelatorios() {
  const router = useRouter();
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [dados, setDados] = useState<RelatorioGerencialDados | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [produtoSelecionado, setProdutoSelecionado] = useState<string | null>(null);

  const carregarRelatorio = useCallback(async (ini?: string, fim?: string) => {
    setCarregando(true);
    try {
      const res = await obterRelatorioGerencialAction(ini, fim);
      if (!res.sucesso || !res.dados) {
        setErro(res.erro || "Sem permissão para visualizar relatórios.");
        return;
      }
      setErro("");
      setDados(res.dados);
      setDataInicio(ini ?? res.dados.dataInicio);
      setDataFim(fim ?? res.dados.dataFim);
    } catch {
      setErro("Servidor indisponível. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    obterRelatorioGerencialAction()
      .then((resultado) => {
        if (!resultado.sucesso || !resultado.dados) {
          setErro(resultado.erro ?? "Sem acesso.");
          return;
        }
        setDados(resultado.dados);
        setDataInicio(resultado.dados.dataInicio);
        setDataFim(resultado.dados.dataFim);
      })
      .catch(() => setErro("Servidor indisponível. Tente novamente."));
  }, []);

  const aplicarAtalho = (tipo: "hoje" | "ontem" | "7dias" | "mes") => {
    const hoje = new Date();
    let ini = new Date(hoje);
    let fim = new Date(hoje);

    if (tipo === "ontem") {
      ini.setDate(hoje.getDate() - 1);
      fim.setDate(hoje.getDate() - 1);
    } else if (tipo === "7dias") {
      ini.setDate(hoje.getDate() - 6);
    } else if (tipo === "mes") {
      ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    }

    const iniStr = formatarDataISO(ini);
    const fimStr = formatarDataISO(fim);
    setDataInicio(iniStr);
    setDataFim(fimStr);
    carregarRelatorio(iniStr, fimStr);
  };

  const formasPagamento = useMemo(() => {
    if (!dados) return [];
    const itens = [
      {
        chave: "DINHEIRO",
        nome: "Dinheiro",
        valor: Math.max(0, dados.totaisPorForma.DINHEIRO),
        valorReal: dados.totaisPorForma.DINHEIRO,
        cor: "#b38b36",
        fundo: "#fcf6e6",
        borda: "#e5d09b",
        texto: "#6b501d",
        Icone: Banknote,
      },
      {
        chave: "PIX",
        nome: "Pix",
        valor: Math.max(0, dados.totaisPorForma.PIX),
        valorReal: dados.totaisPorForma.PIX,
        cor: "#1f7a4c",
        fundo: "#eaf6ef",
        borda: "#b3dbc5",
        texto: "#155434",
        Icone: QrCode,
      },
      {
        chave: "DEBITO",
        nome: "Cartão Débito",
        valor: Math.max(0, dados.totaisPorForma.DEBITO),
        valorReal: dados.totaisPorForma.DEBITO,
        cor: "#2563eb",
        fundo: "#edf3ff",
        borda: "#b8cffc",
        texto: "#1e429f",
        Icone: CreditCard,
      },
      {
        chave: "CREDITO",
        nome: "Cartão Crédito",
        valor: Math.max(0, dados.totaisPorForma.CREDITO),
        valorReal: dados.totaisPorForma.CREDITO,
        cor: "#7c3aed",
        fundo: "#f3eeff",
        borda: "#d0befc",
        texto: "#5123a8",
        Icone: CreditCard,
      },
    ];
    const somaPositiva = itens.reduce((acc, item) => acc + item.valor, 0);
    return itens.map((item) => ({
      ...item,
      porcentagem: somaPositiva > 0 ? Math.round((item.valor / somaPositiva) * 100) : 0,
      fracao: somaPositiva > 0 ? item.valor / somaPositiva : 0,
    }));
  }, [dados]);

  const somaGrafico = useMemo(
    () => formasPagamento.reduce((acc, f) => acc + f.valor, 0),
    [formasPagamento]
  );

  const maiorQtdProduto = useMemo(() => {
    if (!dados || dados.rankingProdutos.length === 0) return 1;
    return Math.max(...dados.rankingProdutos.map((p) => p.quantidadeTotal), 1);
  }, [dados]);

  // Alertas de queda entre o penúltimo e o último dia do período
  const alertasQueda = useMemo(() => {
    if (!dados || dados.evolucaoDiaria.length < 2) return [];
    const ontem = dados.evolucaoDiaria[dados.evolucaoDiaria.length - 2];
    const hoje = dados.evolucaoDiaria[dados.evolucaoDiaria.length - 1];
    const alertas: Array<{ nome: string; anterior: number; atual: number; quedaPct: number; diaAnterior: string; diaAtual: string }> = [];

    const checar = (nome: string, anterior: number, atual: number) => {
      if (anterior >= 2 && atual < anterior) {
        const quedaPct = Math.round(((anterior - atual) / anterior) * 100);
        if (quedaPct >= 30) {
          alertas.push({
            nome,
            anterior,
            atual,
            quedaPct,
            diaAnterior: ontem.dataCurta,
            diaAtual: hoje.dataCurta,
          });
        }
      }
    };

    checar("Almoço", ontem.almoco, hoje.almoco);
    checar("Quentinha", ontem.quentinha, hoje.quentinha);
    checar("Sucos (todos)", ontem.sucos, hoje.sucos);

    // Também checa outros produtos mais vendidos (sem duplicar almoço/quentinha/suco)
    for (const prod of dados.rankingProdutos.slice(0, 8)) {
      if (/almo[çc]o|quentinha|suco/i.test(prod.nome)) continue;
      checar(prod.nome, ontem.produtos[prod.nome] || 0, hoje.produtos[prod.nome] || 0);
    }

    return alertas.sort((a, b) => b.quedaPct - a.quedaPct);
  }, [dados]);

  const maxBarraEvolucao = useMemo(() => {
    if (!dados || dados.evolucaoDiaria.length === 0) return 1;
    let max = 1;
    for (const d of dados.evolucaoDiaria) {
      if (produtoSelecionado) {
        max = Math.max(max, d.produtos[produtoSelecionado] || 0);
      } else {
        max = Math.max(max, d.almoco, d.quentinha, d.sucos);
      }
    }
    return max;
  }, [dados, produtoSelecionado]);

  if (erro) {
    return (
      <div className="min-h-screen p-6 flex flex-col items-center justify-center gap-4">
        <div
          className="flex items-center gap-3 px-5 py-4 rounded-xl font-bold text-base"
          style={{ background: "#fdecec", color: "#9b1c1c", border: "1px solid #f5c2c2" }}
        >
          <AlertCircle size={22} />
          <span>{erro}</span>
        </div>
        <button
          type="button"
          onClick={() => router.push("/login")}
          className="px-5 py-2.5 rounded-xl font-bold text-white cursor-pointer"
          style={{ background: "#171a1d" }}
        >
          Voltar ao Login
        </button>
      </div>
    );
  }

  if (!dados) {
    return (
      <div className="p-8 text-center text-base font-bold" style={{ color: "#6b6454" }}>
        Carregando resumo das vendas...
      </div>
    );
  }

  const raio = 58;
  const circunferencia = 2 * Math.PI * raio;
  let acumulado = 0;

  return (
    <div className="space-y-5 pb-10">
      {/* Cabeçalho simples */}
      <header
        className="rounded-2xl p-4 flex flex-wrap justify-between items-center gap-4"
        style={{ background: "#171a1d", color: "#fff" }}
      >
        <div>
          <h1 className="text-2xl font-black tracking-tight">Resumo das Vendas</h1>
          <p className="text-sm mt-0.5" style={{ color: "#d6cdb8" }}>
            Veja rápido quanto entrou, como pagaram e o que caiu ou subiu dia a dia.
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/pdv")}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold cursor-pointer"
          style={{ background: "#ead394", color: "#171a1d", border: 0 }}
        >
          <ArrowLeft size={18} />
          <span>Voltar ao Caixa</span>
        </button>
      </header>

      {/* Barra de filtro fácil */}
      <section
        className="bg-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        style={{ border: "1px solid #e2ddd2" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-sm font-bold mr-1" style={{ color: "#5b5852" }}>
            <Calendar size={17} />
            Período:
          </span>
          <button
            type="button"
            onClick={() => aplicarAtalho("hoje")}
            className="px-3.5 py-2 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: "#f2efe7", color: "#292d30", border: "1px solid #ddd6c4" }}
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalho("ontem")}
            className="px-3.5 py-2 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: "#f2efe7", color: "#292d30", border: "1px solid #ddd6c4" }}
          >
            Ontem
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalho("7dias")}
            className="px-3.5 py-2 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: "#f2efe7", color: "#292d30", border: "1px solid #ddd6c4" }}
          >
            Últimos 7 dias
          </button>
          <button
            type="button"
            onClick={() => aplicarAtalho("mes")}
            className="px-3.5 py-2 rounded-xl font-bold text-sm cursor-pointer"
            style={{ background: "#f2efe7", color: "#292d30", border: "1px solid #ddd6c4" }}
          >
            Este mês
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="rounded-xl px-3 py-2 text-sm font-bold"
            style={{ border: "1px solid #d7d0bf" }}
          />
          <span className="text-sm font-bold" style={{ color: "#75716b" }}>
            até
          </span>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="rounded-xl px-3 py-2 text-sm font-bold"
            style={{ border: "1px solid #d7d0bf" }}
          />
          <button
            type="button"
            disabled={carregando}
            onClick={() => carregarRelatorio(dataInicio, dataFim)}
            className="px-4 py-2 rounded-xl font-bold text-sm text-white cursor-pointer"
            style={{ background: "#806020", border: 0 }}
          >
            {carregando ? "Buscando..." : "Ver datas"}
          </button>
        </div>
      </section>

      {/* 4 Cartões Grandes de Resumo */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className="rounded-2xl p-5 flex items-center gap-4"
          style={{
            background: "linear-gradient(135deg, #171a1d, #2c3033)",
            color: "#fff",
            borderBottom: "5px solid #e1bf65",
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: "#e1bf6525", color: "#e1bf65" }}
          >
            <Wallet size={30} />
          </div>
          <div className="min-w-0">
            <span className="text-sm font-bold block" style={{ color: "#dfd5bc" }}>
              Total vendido
            </span>
            <strong className="text-2xl font-black block mt-0.5 tabular-nums">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.faturamentoTotalCentavos)}
            </strong>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex items-center gap-4"
          style={{
            background: "#edf3ff",
            color: "#1e3a8a",
            border: "1px solid #b8cffc",
            borderBottom: "5px solid #2563eb",
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: "#2563eb", color: "#fff" }}
          >
            <ShoppingBag size={28} />
          </div>
          <div>
            <span className="text-sm font-bold block" style={{ color: "#1e429f" }}>
              Quantas vendas
            </span>
            <strong className="text-3xl font-black block mt-0.5 tabular-nums">
              {dados.quantidadeVendas}
            </strong>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex items-center gap-4"
          style={{
            background: "#eaf6ef",
            color: "#14532d",
            border: "1px solid #b3dbc5",
            borderBottom: "5px solid #1f7a4c",
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: "#1f7a4c", color: "#fff" }}
          >
            <TrendingUp size={28} />
          </div>
          <div>
            <span className="text-sm font-bold block" style={{ color: "#155434" }}>
              Média por venda
            </span>
            <strong className="text-2xl font-black block mt-0.5 tabular-nums">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.ticketMedioCentavos)}
            </strong>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex items-center gap-4"
          style={
            dados.quantidadeDevolucoes > 0
              ? {
                  background: "#fdecec",
                  color: "#7f1d1d",
                  border: "1px solid #f5c2c2",
                  borderBottom: "5px solid #dc2626",
                }
              : {
                  background: "#f4f6f5",
                  color: "#3f4642",
                  border: "1px solid #d5ddd9",
                  borderBottom: "5px solid #6b7b72",
                }
          }
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              background: dados.quantidadeDevolucoes > 0 ? "#dc2626" : "#6b7b72",
              color: "#fff",
            }}
          >
            <RotateCcw size={28} />
          </div>
          <div>
            <span className="text-sm font-bold block">
              Devoluções ({dados.quantidadeDevolucoes})
            </span>
            <strong className="text-2xl font-black block mt-0.5 tabular-nums">
              {CalculadoraFinanceira.formatarMoedaBRL(dados.totalDevolucoesCentavos)}
            </strong>
          </div>
        </div>
      </section>

      {/* EVOLUÇÃO DIA A DIA + ALERTA DE QUEDA */}
      <section
        className="bg-white rounded-2xl p-5 space-y-4"
        style={{ border: "1px solid #e2ddd2" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black flex items-center gap-2" style={{ color: "#171a1d" }}>
              <BarChart3 size={22} style={{ color: "#806020" }} />
              Evolução dia a dia
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "#6b6454" }}>
              Compare <strong>Almoço</strong>, <strong>Quentinha</strong> e <strong>Sucos</strong> (ou escolha outro item abaixo).
            </p>
          </div>

          {dados.evolucaoDiaria.length <= 1 && (
            <button
              type="button"
              onClick={() => aplicarAtalho("7dias")}
              className="px-4 py-2 rounded-xl font-bold text-sm text-white cursor-pointer"
              style={{ background: "#2563eb", border: 0 }}
            >
              Comparar últimos 7 dias
            </button>
          )}
        </div>

        {/* Alerta automático para lembrar os garçons */}
        {dados.evolucaoDiaria.length >= 2 && (
          alertasQueda.length > 0 ? (
            <div
              className="rounded-xl p-4 space-y-2"
              style={{ background: "#fff4e5", border: "2px solid #f59e0b" }}
            >
              <div className="flex items-center gap-2 font-black text-sm" style={{ color: "#92400e" }}>
                <AlertTriangle size={20} style={{ color: "#d97706" }} />
                <span>Atenção — caiu em relação ao dia anterior! Avisar os garçons para oferecer:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {alertasQueda.map((alerta) => (
                  <span
                    key={alerta.nome}
                    className="px-3 py-1.5 rounded-lg text-sm font-bold"
                    style={{ background: "#fff", color: "#92400e", border: "1px solid #fcd34d" }}
                  >
                    {alerta.nome}: caiu de <strong>{alerta.anterior}</strong> ({alerta.diaAnterior}) para{" "}
                    <strong style={{ color: "#dc2626" }}>{alerta.atual}</strong> ({alerta.diaAtual}) • -{alerta.quedaPct}%
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl px-4 py-3 flex items-center gap-2 text-sm font-bold"
              style={{ background: "#eaf6ef", color: "#155434", border: "1px solid #b3dbc5" }}
            >
              <CheckCircle2 size={18} />
              <span>Nenhuma queda forte de um dia pro outro nos itens principais.</span>
            </div>
          )
        )}

        {/* Seletor rápido de comparação */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setProdutoSelecionado(null)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer"
            style={
              produtoSelecionado === null
                ? { background: "#171a1d", color: "#fff", border: "1px solid #171a1d" }
                : { background: "#f2efe7", color: "#42413d", border: "1px solid #ddd6c4" }
            }
          >
            Almoço × Quentinha × Sucos
          </button>

          {dados.rankingProdutos.slice(0, 8).map((prod) => (
            <button
              key={prod.nome}
              type="button"
              onClick={() => setProdutoSelecionado(prod.nome)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              style={
                produtoSelecionado === prod.nome
                  ? { background: "#806020", color: "#fff", border: "1px solid #806020" }
                  : { background: "#f8f6f0", color: "#42413d", border: "1px solid #ddd6c4" }
              }
            >
              {prod.nome}
            </button>
          ))}
        </div>

        {/* Legenda */}
        {produtoSelecionado === null ? (
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold" style={{ color: "#42413d" }}>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded inline-block" style={{ background: "#b38b36" }} />
              Almoço
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded inline-block" style={{ background: "#2563eb" }} />
              Quentinha
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded inline-block" style={{ background: "#1f7a4c" }} />
              Sucos (todos os sabores)
            </span>
          </div>
        ) : (
          <div className="text-xs font-bold" style={{ color: "#6b501d" }}>
            Mostrando quantidade vendida por dia de: <strong>{produtoSelecionado}</strong>
          </div>
        )}

        {/* Gráfico de barras agrupadas por dia */}
        <div className="overflow-x-auto pb-2">
          <div className="flex items-end gap-4 min-w-max px-2 pt-8 pb-2" style={{ borderBottom: "2px solid #e2ddd2" }}>
            {dados.evolucaoDiaria.map((dia) => {
              const alturaMaxPx = 150;
              const calcAltura = (valor: number) =>
                valor > 0 ? Math.max(10, Math.round((valor / maxBarraEvolucao) * alturaMaxPx)) : 4;

              return (
                <div key={dia.data} className="flex flex-col items-center gap-2 min-w-[76px]">
                  <div className="flex items-end justify-center gap-1.5" style={{ height: `${alturaMaxPx + 22}px` }}>
                    {produtoSelecionado === null ? (
                      <>
                        {/* Almoço */}
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-xs font-black tabular-nums" style={{ color: "#6b501d" }}>
                            {dia.almoco}
                          </span>
                          <div
                            title={`Almoço (${dia.dataCurta}): ${dia.almoco}`}
                            className="w-5 rounded-t-md transition-all"
                            style={{
                              height: `${calcAltura(dia.almoco)}px`,
                              background: dia.almoco > 0 ? "#b38b36" : "#e5dfd2",
                            }}
                          />
                        </div>
                        {/* Quentinha */}
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-xs font-black tabular-nums" style={{ color: "#1e429f" }}>
                            {dia.quentinha}
                          </span>
                          <div
                            title={`Quentinha (${dia.dataCurta}): ${dia.quentinha}`}
                            className="w-5 rounded-t-md transition-all"
                            style={{
                              height: `${calcAltura(dia.quentinha)}px`,
                              background: dia.quentinha > 0 ? "#2563eb" : "#e5dfd2",
                            }}
                          />
                        </div>
                        {/* Sucos */}
                        <div className="flex flex-col items-center gap-1">
                          <span className="text-xs font-black tabular-nums" style={{ color: "#155434" }}>
                            {dia.sucos}
                          </span>
                          <div
                            title={`Sucos (${dia.dataCurta}): ${dia.sucos}`}
                            className="w-5 rounded-t-md transition-all"
                            style={{
                              height: `${calcAltura(dia.sucos)}px`,
                              background: dia.sucos > 0 ? "#1f7a4c" : "#e5dfd2",
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      (() => {
                        const qtd = dia.produtos[produtoSelecionado] || 0;
                        return (
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-sm font-black tabular-nums" style={{ color: "#6b501d" }}>
                              {qtd}
                            </span>
                            <div
                              title={`${produtoSelecionado} (${dia.dataCurta}): ${qtd}`}
                              className="w-10 rounded-t-md transition-all"
                              style={{
                                height: `${calcAltura(qtd)}px`,
                                background: qtd > 0 ? "#806020" : "#e5dfd2",
                              }}
                            />
                          </div>
                        );
                      })()
                    )}
                  </div>
                  <div className="text-center leading-tight">
                    <strong className="text-xs block" style={{ color: "#171a1d" }}>
                      {dia.dataCurta}
                    </strong>
                    <span className="text-[11px]" style={{ color: "#75716b" }}>
                      {dia.quantidadeVendas} vend.
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Gráfico visual: Como os clientes pagaram */}
      <section
        className="bg-white rounded-2xl p-5"
        style={{ border: "1px solid #e2ddd2" }}
      >
        <h2 className="text-lg font-black mb-4" style={{ color: "#171a1d" }}>
          Como os clientes pagaram
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-center">
          <div className="flex flex-col items-center justify-center">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg viewBox="0 0 150 150" className="w-full h-full" style={{ transform: "rotate(-90deg)" }}>
                <circle cx="75" cy="75" r={raio} fill="none" stroke="#ece8de" strokeWidth="22" />
                {somaGrafico > 0 &&
                  formasPagamento.map((forma) => {
                    if (forma.fracao <= 0) return null;
                    const comprimento = forma.fracao * circunferencia;
                    const deslocamento = -acumulado;
                    acumulado += comprimento;
                    return (
                      <circle
                        key={forma.chave}
                        cx="75"
                        cy="75"
                        r={raio}
                        fill="none"
                        stroke={forma.cor}
                        strokeWidth="22"
                        strokeDasharray={`${comprimento} ${circunferencia}`}
                        strokeDashoffset={deslocamento}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <span className="text-xs font-bold" style={{ color: "#75716b" }}>
                  {somaGrafico > 0 ? "Líquido" : "Sem vendas"}
                </span>
                <strong className="text-base font-black tabular-nums" style={{ color: "#171a1d" }}>
                  {CalculadoraFinanceira.formatarMoedaBRL(dados.faturamentoTotalCentavos)}
                </strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {formasPagamento.map((forma) => {
              const Icone = forma.Icone;
              return (
                <div
                  key={forma.chave}
                  className="rounded-xl p-4 flex flex-col gap-2"
                  style={{ background: forma.fundo, border: `1px solid ${forma.borda}` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-bold text-sm" style={{ color: forma.texto }}>
                      <Icone size={20} />
                      {forma.nome}
                    </span>
                    <span
                      className="text-sm font-black px-2 py-0.5 rounded-full text-white"
                      style={{ background: forma.cor }}
                    >
                      {forma.porcentagem}%
                    </span>
                  </div>
                  <strong className="text-2xl font-black tabular-nums" style={{ color: "#171a1d" }}>
                    {CalculadoraFinanceira.formatarMoedaBRL(forma.valorReal)}
                  </strong>
                  <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: "#ffffffcc" }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${forma.porcentagem}%`, background: forma.cor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Devoluções */}
      <section
        className="bg-white rounded-2xl p-4"
        style={{ border: "1px solid #e2ddd2" }}
      >
        {dados.quantidadeDevolucoes === 0 ? (
          <div className="flex items-center gap-3 font-bold text-sm" style={{ color: "#1f7a4c" }}>
            <CheckCircle2 size={22} />
            <span>Nenhuma devolução nesse período.</span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: "#eee8da" }}>
              <h2 className="text-base font-black flex items-center gap-2" style={{ color: "#9b1c1c" }}>
                <RotateCcw size={18} />
                Devoluções feitas ({dados.quantidadeDevolucoes})
              </h2>
              <span className="text-sm font-bold" style={{ color: "#5b5852" }}>
                Bruto: {CalculadoraFinanceira.formatarMoedaBRL(dados.faturamentoBrutoCentavos)} · Devolvido:{" "}
                <strong style={{ color: "#dc2626" }}>
                  {CalculadoraFinanceira.formatarMoedaBRL(dados.totalDevolucoesCentavos)}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {dados.devolucoes.map((devolucao, indice) => (
                <div
                  key={indice}
                  className="rounded-xl p-3 flex items-center justify-between gap-3"
                  style={{ background: "#fdecec", border: "1px solid #f5c2c2" }}
                >
                  <div>
                    <strong className="text-sm block" style={{ color: "#7f1d1d" }}>
                      {devolucao.codigo} · {devolucao.motivo}
                    </strong>
                    <span className="text-xs" style={{ color: "#9b1c1c" }}>
                      {devolucao.data}
                    </span>
                  </div>
                  <strong className="text-base font-black tabular-nums" style={{ color: "#9b1c1c" }}>
                    {CalculadoraFinanceira.formatarMoedaBRL(devolucao.valorCentavos)}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* O que mais saiu + Últimas vendas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section
          className="bg-white rounded-2xl p-5 space-y-3"
          style={{ border: "1px solid #e2ddd2" }}
        >
          <h2 className="text-lg font-black flex items-center gap-2 border-b pb-2.5" style={{ color: "#171a1d", borderColor: "#eee8da" }}>
            <Trophy size={20} style={{ color: "#b38b36" }} />
            O que mais vendeu
          </h2>

          {dados.rankingProdutos.length === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: "#75716b" }}>
              Nenhuma venda nesse período.
            </p>
          ) : (
            <div className="space-y-3">
              {dados.rankingProdutos.map((prod, idx) => {
                const largura = Math.max(8, Math.round((prod.quantidadeTotal / maiorQtdProduto) * 100));
                const corBarra =
                  idx === 0 ? "#b38b36" : idx === 1 ? "#2563eb" : idx === 2 ? "#1f7a4c" : "#64748b";
                return (
                  <div key={prod.nome} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0"
                          style={{ background: corBarra }}
                        >
                          {idx + 1}º
                        </span>
                        <strong className="truncate" style={{ color: "#171a1d" }}>
                          {prod.nome}
                        </strong>
                      </span>
                      <span className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span
                          className="text-xs font-bold px-2 py-0.5 rounded-full"
                          style={{ background: "#f2efe7", color: "#42413d" }}
                        >
                          {prod.quantidadeTotal} un.
                        </span>
                        <strong style={{ color: "#1f7a4c" }}>
                          {CalculadoraFinanceira.formatarMoedaBRL(prod.valorTotalCentavos)}
                        </strong>
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: "#f2efe7" }}>
                      <div className="h-full rounded-full" style={{ width: `${largura}%`, background: corBarra }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          className="bg-white rounded-2xl p-5 space-y-3"
          style={{ border: "1px solid #e2ddd2" }}
        >
          <h2 className="text-lg font-black flex items-center gap-2 border-b pb-2.5" style={{ color: "#171a1d", borderColor: "#eee8da" }}>
            <Receipt size={20} style={{ color: "#2563eb" }} />
            Últimas vendas (clique para ver a nota)
          </h2>

          {dados.ultimasVendas.length === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: "#75716b" }}>
              Nenhuma venda nesse período.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {dados.ultimasVendas.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => router.push(`/vendas/${v.id}/recibo`)}
                  className="w-full rounded-xl p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  style={{ background: "#faf8f3", border: "1px solid #e7e1d3" }}
                >
                  <div className="min-w-0">
                    <p className="font-black text-sm truncate" style={{ color: "#171a1d" }}>
                      {v.codigoDiario} • {v.identificacao}
                    </p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: "#6b6454" }}>
                      {v.fechadaEm} · <strong>{v.formasResumo}</strong>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <strong className="text-base font-black block tabular-nums" style={{ color: "#1f7a4c" }}>
                      {CalculadoraFinanceira.formatarMoedaBRL(v.valorTotalCentavos)}
                    </strong>
                    <span className="text-xs font-bold underline" style={{ color: "#2563eb" }}>
                      Ver nota
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}