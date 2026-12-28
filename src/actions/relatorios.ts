"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction } from "@/actions/autenticacao";

export interface EvolucaoDiariaItem {
  data: string;
  dataCurta: string;
  faturamentoCentavos: number;
  quantidadeVendas: number;
  almoco: number;
  quentinha: number;
  sucos: number;
  produtos: Record<string, number>;
}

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
  evolucaoDiaria: EvolucaoDiariaItem[];
}

const FUSO_RESTAURANTE = "America/Sao_Paulo";

function formatarDiaLocal(dt: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: FUSO_RESTAURANTE }).format(dt);
}

function dataCalendarioValida(dataISO: string): boolean {
  const calendario = new Date(`${dataISO}T00:00:00.000Z`);
  return Number.isFinite(calendario.getTime()) && calendario.toISOString().slice(0, 10) === dataISO;
}

function formatarDataCurta(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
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
  const dataPadrao = formatarDiaLocal(hoje);
  const inicioStr = dataInicioISO || dataPadrao;
  const fimStr = dataFimISO || dataPadrao;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicioStr) || !/^\d{4}-\d{2}-\d{2}$/.test(fimStr) || inicioStr > fimStr) return { sucesso: false, erro: "Informe um período válido." };
  if (!dataCalendarioValida(inicioStr) || !dataCalendarioValida(fimStr)) return { sucesso: false, erro: "Data inválida." };
  const inicioData = new Date(`${inicioStr}T00:00:00.000-03:00`);
  const fimData = new Date(`${fimStr}T23:59:59.999-03:00`);
  const comandasFechadas = await db.orm.public.Comanda.where(c => c.status.in(["FECHADA", "CANCELADA"]))
    .where(c => c.fechadaEm.gte(inicioData)).where(c => c.fechadaEm.lte(fimData)).all();
  const comandasPeriodo = comandasFechadas.filter((c) => {
    const dt = c.fechadaEm || c.abertaEm;
    return dt >= inicioData && dt <= fimData;
  });
  const comandasAtivas = comandasPeriodo.filter((c) => c.status === "FECHADA");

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
    devolucoes.push({ codigo: dados.codigo ?? String(dados.comandaId), motivo: dados.motivo ?? "Estorno", valorCentavos: dados.totalCentavos ?? 0, data: log.criadoEm.toLocaleString("pt-BR", { timeZone: FUSO_RESTAURANTE }) });
  }
  const totalDevolucoesCentavos = devolucoes.reduce((soma, devolucao) => soma + devolucao.valorCentavos, 0);
  const faturamentoTotalCentavos = faturamentoBrutoCentavos - totalDevolucoesCentavos;
  const quantidadeVendas = comandasAtivas.length;
  const ticketMedioCentavos =
    quantidadeVendas > 0 ? Math.round(faturamentoTotalCentavos / quantidadeVendas) : 0;

  const idsComandasAtivas = new Set(comandasAtivas.map((c) => c.id));
  const todosItens = idsComandasAtivas.size ? await db.orm.public.ItemComanda.where(i => i.comandaId.in([...idsComandasAtivas])).all() : [];
  const itensPeriodo = todosItens.filter(
    (i) => idsComandasAtivas.has(i.comandaId) && !i.cancelado
  );

  // Agrupamento dia a dia (Almoço, Quentinha, Sucos e demais produtos)
  const mapaDias = new Map<string, EvolucaoDiariaItem>();
  const garantirDia = (dia: string) => {
    let reg = mapaDias.get(dia);
    if (!reg) {
      reg = {
        data: dia,
        dataCurta: formatarDataCurta(dia),
        faturamentoCentavos: 0,
        quantidadeVendas: 0,
        almoco: 0,
        quentinha: 0,
        sucos: 0,
        produtos: {},
      };
      mapaDias.set(dia, reg);
    }
    return reg;
  };

  const diffDias = Math.round((fimData.getTime() - inicioData.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDias <= 62) {
    const cursor = new Date(`${inicioStr}T12:00:00.000Z`);
    const limite = new Date(`${fimStr}T12:00:00.000Z`);
    while (cursor <= limite) {
      garantirDia(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const mapaComandaDia = new Map<number, string>();
  for (const c of comandasAtivas) {
    const dt = c.fechadaEm || c.abertaEm;
    const dia = formatarDiaLocal(dt);
    mapaComandaDia.set(c.id, dia);
    const reg = garantirDia(dia);
    reg.faturamentoCentavos += c.valorTotalCentavos;
    reg.quantidadeVendas += 1;
  }

  const mapaProdutos = new Map<string, { quantidadeTotal: number; valorTotalCentavos: number }>();
  for (const item of itensPeriodo) {
    const atual = mapaProdutos.get(item.nomeHistorico) || {
      quantidadeTotal: 0,
      valorTotalCentavos: 0,
    };
    atual.quantidadeTotal += item.quantidade;
    atual.valorTotalCentavos += item.subtotalCentavos;
    mapaProdutos.set(item.nomeHistorico, atual);

    const dia = mapaComandaDia.get(item.comandaId);
    if (dia) {
      const reg = garantirDia(dia);
      reg.produtos[item.nomeHistorico] = (reg.produtos[item.nomeHistorico] || 0) + item.quantidade;
      if (/almo[çc]o/i.test(item.nomeHistorico)) reg.almoco += item.quantidade;
      if (/quentinha/i.test(item.nomeHistorico)) reg.quentinha += item.quantidade;
      if (/suco/i.test(item.nomeHistorico)) reg.sucos += item.quantidade;
    }
  }

  const evolucaoDiaria = Array.from(mapaDias.values()).sort((a, b) => a.data.localeCompare(b.data));

  const rankingProdutos = Array.from(mapaProdutos.entries())
    .map(([nome, info]) => ({
      nome,
      quantidadeTotal: info.quantidadeTotal,
      valorTotalCentavos: info.valorTotalCentavos,
    }))
    .sort((a, b) => b.quantidadeTotal - a.quantidadeTotal
      || b.valorTotalCentavos - a.valorTotalCentavos
      || a.nome.localeCompare(b.nome, "pt-BR"));

  const ultimasVendas = comandasAtivas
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
        fechadaEm: dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO_RESTAURANTE }),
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
      evolucaoDiaria,
    },
  };
}