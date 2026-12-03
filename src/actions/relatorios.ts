"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction } from "@/actions/autenticacao";

export interface RelatorioGerencialDados {
  dataInicio: string;
  dataFim: string;
  faturamentoTotalCentavos: number;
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

  const inicioData = new Date(`${inicioStr}T00:00:00`);
  const fimData = new Date(`${fimStr}T23:59:59.999`);

  const comandasFechadas = await db.orm.public.Comanda.where({ status: "FECHADA" }).all();
  const comandasPeriodo = comandasFechadas.filter((c) => {
    const dt = c.fechadaEm || c.abertaEm;
    return dt >= inicioData && dt <= fimData;
  });

  const idsComandas = new Set(comandasPeriodo.map((c) => c.id));
  const todosPagamentos = await db.orm.public.Pagamento.all();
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
  const faturamentoTotalCentavos = comandasPeriodo.reduce(
    (acc, c) => acc + c.valorTotalCentavos,
    0
  );
  const quantidadeVendas = comandasPeriodo.length;
  const ticketMedioCentavos =
    quantidadeVendas > 0 ? Math.round(faturamentoTotalCentavos / quantidadeVendas) : 0;

  const todosItens = await db.orm.public.ItemComanda.all();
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
    .sort((a, b) => b.valorTotalCentavos - a.valorTotalCentavos);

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
      quantidadeVendas,
      ticketMedioCentavos,
      totaisPorForma,
      rankingProdutos,
      ultimasVendas,
    },
  };
}
