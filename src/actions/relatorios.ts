"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction } from "@/actions/autenticacao";

export interface RelatorioGerencialDados {
  dataInicio: string;
  dataFim: string;
  faturamentoTotalCentavos: number;
  faturamentoBrutoCentavos: number;
  totalDevolucoesCentavos: number;
  quantidadeDevolucoes: number;
  devolucoes: Array<{ codigo: string; motivo: string; valorCentavos: number; data: string }>;
  quantidadeVendas: number;
  ticketMedioCentavos: number;
  totaisPorForma: {
    DINHEIRO: number;
    PIX: number;
    DEBITO: number;
    CREDITO: number;
  };
  rankingProdutos: Array<{
    nome: string;
    quantidadeTotal: number;
    valorTotalCentavos: number;
  }>;
  ultimasVendas: Array<{
    id: number;
    codigoDiario: string;
    identificacao: string;
    valorTotalCentavos: number;
    formasResumo: string;
    fechadaEm: string;
  }>;
}

export async function obterRelatorioGerencialAction(
  dataInicioISO?: string,
  dataFimISO?: string
): Promise<{ sucesso: boolean; dados?: RelatorioGerencialDados; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "GERENTE" && sessao.perfil !== "CAIXA")) {
    return { sucesso: false, erro: "Acesso restrito a Gerente e Caixa." };
  }

  const hoje = new Date();
  const dataPadrao = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  const inicioStr = dataInicioISO || dataPadrao;
  const fimStr = dataFimISO || dataPadrao;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicioStr) || !/^\d{4}-\d{2}-\d{2}$/.test(fimStr) || inicioStr > fimStr) return { sucesso: false, erro: "Informe um período válido." };
  const inicioData = new Date(`${inicioStr}T00:00:00`);
  const fimData = new Date(`${fimStr}T23:59:59.999`);

  if (!Number.isFinite(inicioData.getTime()) || !Number.isFinite(fimData.getTime()) || inicioData.getFullYear() !== Number(inicioStr.slice(0,4)) || inicioData.getMonth()+1 !== Number(inicioStr.slice(5,7)) || inicioData.getDate() !== Number(inicioStr.slice(8,10)) || fimData.getFullYear() !== Number(fimStr.slice(0,4)) || fimData.getMonth()+1 !== Number(fimStr.slice(5,7)) || fimData.getDate() !== Number(fimStr.slice(8,10))) return { sucesso: false, erro: "Data inválida." };
  const comandasFechadas = await db.orm.public.Comanda.where(c => c.status.in(["FECHADA", "CANCELADA"]))
    .where(c => c.fechadaEm.gte(inicioData)).where(c => c.fechadaEm.lte(fimData)).all();
  const comandasPeriodo = comandasFechadas.filter((c) => {
    const dt = c.fechadaEm || c.abertaEm;
    return dt >= inicioData && dt <= fimData;
  });

  const idsComandas = new Set(comandasPeriodo.map((c) => c.id));
  const todosPagamentos = idsComandas.size ? await db.orm.public.Pagamento.where(p => p.comandaId.in([...idsComandas])).all() : [];
  const pagamentosPeriodo = todosPagamentos.filter((p) => idsComandas.has(p.comandaId));

  const totaisPorForma = {
    DINHEIRO: 0,
    PIX: 0,
    DEBITO: 0,
    CREDITO: 0,
  };

  for (const pg of pagamentosPeriodo) {
    if (pg.forma in totaisPorForma) {
      totaisPorForma[pg.forma as keyof typeof totaisPorForma] += pg.valorCentavos;
    }
  }
  const faturamentoBrutoCentavos = comandasPeriodo.reduce(
    (acc, c) => acc + c.valorTotalCentavos,
    0
  );
  const logsDevolucao = await db.orm.public.LogAuditoria.where({ acao: "DEVOLUCAO_VENDA" })
    .where(log => log.criadoEm.gte(inicioData)).where(log => log.criadoEm.lte(fimData)).orderBy(log => log.id.desc()).all();
  const devolucoes: RelatorioGerencialDados["devolucoes"] = [];
  for (const log of logsDevolucao) {
    let dados: { comandaId?: number; codigo?: string; motivo?: string; totalCentavos?: number; pagamentos?: Array<{ forma: keyof typeof totaisPorForma; valorCentavos: number }> };
    try { dados = JSON.parse(log.detalhes); }
    catch {
      const codigo = log.detalhes.match(/\d{6}-\d{4}/)?.[0];
      const comanda = codigo ? await db.orm.public.Comanda.where({ codigoDiario: codigo }).first() : null;
      if (!comanda) continue;
      dados = { comandaId: comanda.id, codigo: comanda.codigoDiario, totalCentavos: comanda.valorTotalCentavos, motivo: log.detalhes };
    }
    if (!dados.comandaId) continue;
    const pagamentos = dados.pagamentos ?? await db.orm.public.Pagamento.where({ comandaId: dados.comandaId }).all();
    for (const pagamento of pagamentos) if (pagamento.forma in totaisPorForma) totaisPorForma[pagamento.forma as keyof typeof totaisPorForma] -= pagamento.valorCentavos;
    devolucoes.push({ codigo: dados.codigo ?? String(dados.comandaId), motivo: dados.motivo ?? "Estorno", valorCentavos: dados.totalCentavos ?? 0, data: log.criadoEm.toLocaleString("pt-BR") });
  }
  const totalDevolucoesCentavos = devolucoes.reduce((soma, devolucao) => soma + devolucao.valorCentavos, 0);
  const faturamentoTotalCentavos = faturamentoBrutoCentavos - totalDevolucoesCentavos;
  const quantidadeVendas = comandasPeriodo.length;
  const ticketMedioCentavos =
    quantidadeVendas > 0 ? Math.round(faturamentoTotalCentavos / quantidadeVendas) : 0;

  const todosItens = idsComandas.size ? await db.orm.public.ItemComanda.where(i => i.comandaId.in([...idsComandas])).all() : [];
  const itensPeriodo = todosItens.filter(
    (i) => idsComandas.has(i.comandaId) && !i.cancelado
  );

  const mapaProdutos = new Map<string, { quantidadeTotal: number; valorTotalCentavos: number }>();
  for (const item of itensPeriodo) {
    const atual = mapaProdutos.get(item.nomeHistorico) || {
      quantidadeTotal: 0,
      valorTotalCentavos: 0,
    };
    atual.quantidadeTotal += item.quantidade;
    atual.valorTotalCentavos += item.subtotalCentavos;
    mapaProdutos.set(item.nomeHistorico, atual);
  }

  const rankingProdutos = Array.from(mapaProdutos.entries())
    .map(([nome, info]) => ({
      nome,
      quantidadeTotal: info.quantidadeTotal,
      valorTotalCentavos: info.valorTotalCentavos,
    }))
    .sort((a, b) => b.quantidadeTotal - a.quantidadeTotal
      || b.valorTotalCentavos - a.valorTotalCentavos
      || a.nome.localeCompare(b.nome, "pt-BR"));

  const ultimasVendas = comandasPeriodo
    .sort((a, b) => b.id - a.id)
    .map((c) => {
      const pgs = pagamentosPeriodo.filter((p) => p.comandaId === c.id);
      const formasResumo = pgs.map((p) => p.forma).join(" + ") || "N/A";
      const dt = c.fechadaEm || c.abertaEm;
      return {
        id: c.id,
        codigoDiario: c.codigoDiario,
        identificacao: c.numeroComandaPapel
          ? `Comanda #${c.numeroComandaPapel}`
          : c.nomeResponsavel,
        valorTotalCentavos: c.valorTotalCentavos,
        formasResumo,
        fechadaEm: dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      };
    });

  return {
    sucesso: true,
    dados: {
      dataInicio: inicioStr,
      dataFim: fimStr,
      faturamentoTotalCentavos,
      faturamentoBrutoCentavos, totalDevolucoesCentavos, quantidadeDevolucoes: devolucoes.length, devolucoes,
      quantidadeVendas,
      ticketMedioCentavos,
      totaisPorForma,
      rankingProdutos,
      ultimasVendas,
    },
  };
}
