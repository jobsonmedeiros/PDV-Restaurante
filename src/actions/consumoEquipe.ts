"use server";

import { randomUUID } from "node:crypto";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { db } from "@/prisma/db";

export type FormaAcertoEquipe = "DESCONTO_SALARIO" | "PIX" | "DINHEIRO";
export type FiltroStatusConsumo = "ABERTO" | "PAGO" | "TODOS";

export interface ProdutoConsumoOption {
  id: number;
  nome: string;
  precoCentavos: number;
  controlarEstoque: boolean;
  estoqueAtual: number;
}

export interface RegistroConsumoEquipe {
  id: string;
  pessoaNome: string;
  produtoId: number | null;
  descricaoItem: string;
  quantidade: number;
  precoUnitarioCentavos: number;
  descontoPercentual: number;
  descontoCentavos: number;
  valorTotalCentavos: number;
  observacao: string | null;
  status: "ABERTO" | "PAGO";
  formaAcerto: FormaAcertoEquipe | null;
  criadoEm: string;
  pagoEm: string | null;
}

export interface ResumoPessoaConsumo {
  pessoaNome: string;
  totalAbertoCentavos: number;
  itensAbertos: number;
  totalPagoCentavos: number;
}

export interface DadosConsumoEquipe {
  produtos: ProdutoConsumoOption[];
  pessoasSugeridas: string[];
  registros: RegistroConsumoEquipe[];
  resumos: ResumoPessoaConsumo[];
  totalGeralAbertoCentavos: number;
  totalItensAbertos: number;
}

async function exigirAcessoGerenciaOuCaixa() {
  const sessao = await exigirSessao();
  if (sessao.perfil !== "GERENTE" && sessao.perfil !== "CAIXA") {
    throw new ErroRegra("Apenas Gerente ou Caixa podem gerenciar o consumo da equipe.");
  }
  return sessao;
}

export async function listarConsumoEquipeAction(
  filtro: FiltroStatusConsumo = "TODOS",
): Promise<DadosConsumoEquipe> {
  await exigirAcessoGerenciaOuCaixa();

  const [produtosRaw, usuariosRaw, todosRegistrosRaw] = await Promise.all([
    db.orm.public.Produto
      .where({ ativo: true })
      .orderBy((p) => p.nome.asc())
      .all(),
    db.orm.public.Usuario
      .where({ ativo: true })
      .select("nome")
      .orderBy((u) => u.nome.asc())
      .all(),
    db.orm.public.ConsumoEquipe
      .orderBy((c) => c.criadoEm.desc())
      .all(),
  ]);

  const nomesSet = new Set<string>();
  for (const u of usuariosRaw) {
    const n = u.nome.trim();
    if (n) nomesSet.add(n);
  }
  for (const r of todosRegistrosRaw) {
    const n = r.pessoaNome.trim();
    if (n) nomesSet.add(n);
  }

  const mapaResumos = new Map<string, ResumoPessoaConsumo>();
  let totalGeralAbertoCentavos = 0;
  let totalItensAbertos = 0;

  for (const r of todosRegistrosRaw) {
    const chave = r.pessoaNome.trim();
    const atual = mapaResumos.get(chave) ?? {
      pessoaNome: chave,
      totalAbertoCentavos: 0,
      itensAbertos: 0,
      totalPagoCentavos: 0,
    };
    if (r.status === "ABERTO") {
      atual.totalAbertoCentavos += r.valorTotalCentavos;
      atual.itensAbertos += r.quantidade;
      totalGeralAbertoCentavos += r.valorTotalCentavos;
      totalItensAbertos += r.quantidade;
    } else {
      atual.totalPagoCentavos += r.valorTotalCentavos;
    }
    mapaResumos.set(chave, atual);
  }

  const filtrados = filtro === "TODOS"
    ? todosRegistrosRaw
    : todosRegistrosRaw.filter((r) => r.status === filtro);

  return {
    produtos: produtosRaw.map((p) => ({
      id: p.id,
      nome: p.nome,
      precoCentavos: p.precoCentavos,
      controlarEstoque: p.controlarEstoque,
      estoqueAtual: p.estoqueAtual,
    })),
    pessoasSugeridas: [...nomesSet].sort((a, b) => a.localeCompare(b, "pt-BR")),
    registros: filtrados.map((r) => ({
      id: r.id,
      pessoaNome: r.pessoaNome,
      produtoId: r.produtoId,
      descricaoItem: r.descricaoItem,
      quantidade: r.quantidade,
      precoUnitarioCentavos: r.precoUnitarioCentavos,
      descontoPercentual: r.descontoPercentual,
      descontoCentavos: r.descontoCentavos,
      valorTotalCentavos: r.valorTotalCentavos,
      observacao: r.observacao,
      status: r.status,
      formaAcerto: r.formaAcerto,
      criadoEm: r.criadoEm.toISOString(),
      pagoEm: r.pagoEm ? r.pagoEm.toISOString() : null,
    })),
    resumos: [...mapaResumos.values()].sort((a, b) => b.totalAbertoCentavos - a.totalAbertoCentavos),
    totalGeralAbertoCentavos,
    totalItensAbertos,
  };
}

export interface EntradaNovoConsumo {
  pessoaNome: string;
  produtoId: number | null;
  descricaoManual?: string;
  precoManualCentavos?: number;
  quantidade: number;
  descontoPercentual: number;
  observacao?: string;
}

export async function registrarConsumoEquipeAction(entrada: EntradaNovoConsumo) {
  await exigirAcessoGerenciaOuCaixa();

  const pessoaNome = entrada.pessoaNome.trim();
  if (pessoaNome.length < 2) {
    throw new ErroRegra("Informe o nome da pessoa (pelo menos 2 caracteres).");
  }
  const quantidade = Math.trunc(entrada.quantidade);
  if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > 99) {
    throw new ErroRegra("A quantidade deve ser entre 1 e 99.");
  }
  const descontoPercentual = Math.trunc(entrada.descontoPercentual);
  if (!Number.isSafeInteger(descontoPercentual) || descontoPercentual < 0 || descontoPercentual > 100) {
    throw new ErroRegra("O desconto deve ser entre 0% e 100%.");
  }

  const observacao = entrada.observacao?.trim() || null;

  return transacaoOperacional(async (transacao) => {
    let produtoId: number | null = null;
    let descricaoItem = "";
    let precoUnitarioCentavos = 0;

    if (entrada.produtoId !== null) {
      const produto = await transacao.orm.public.Produto
        .where({ id: entrada.produtoId })
        .forNoKeyUpdate()
        .first();
      if (!produto) throw new ErroRegra("Produto não encontrado.");
      produtoId = produto.id;
      descricaoItem = produto.nome;
      precoUnitarioCentavos = produto.precoCentavos;

      if (produto.controlarEstoque) {
        const novoEstoque = produto.estoqueAtual - quantidade;
        await transacao.orm.public.Produto
          .where({ id: produto.id })
          .update({ estoqueAtual: novoEstoque });
        await transacao.orm.public.MovimentacaoEstoque.create({
          id: randomUUID(),
          produtoId: produto.id,
          tipo: "SAIDA_VENDA",
          quantidade,
          variacaoEstoque: -quantidade,
          observacao: `Consumo equipe: ${pessoaNome}`,
          sincronizado: false,
          sincronizadoEm: null,
        });
      }
    } else {
      descricaoItem = (entrada.descricaoManual ?? "").trim();
      precoUnitarioCentavos = Math.trunc(entrada.precoManualCentavos ?? 0);
      if (descricaoItem.length < 2) {
        throw new ErroRegra("Informe o nome do item.");
      }
      if (!Number.isSafeInteger(precoUnitarioCentavos) || precoUnitarioCentavos <= 0) {
        throw new ErroRegra("Informe um preço válido maior que zero.");
      }
    }

    const brutoCentavos = precoUnitarioCentavos * quantidade;
    const descontoCentavos = Math.round((brutoCentavos * descontoPercentual) / 100);
    const valorTotalCentavos = Math.max(0, brutoCentavos - descontoCentavos);

    await transacao.orm.public.ConsumoEquipe.create({
      id: randomUUID(),
      pessoaNome,
      produtoId,
      descricaoItem,
      quantidade,
      precoUnitarioCentavos,
      descontoPercentual,
      descontoCentavos,
      valorTotalCentavos,
      observacao,
      status: "ABERTO",
      formaAcerto: null,
      pagoEm: null,
      sincronizado: false,
      sincronizadoEm: null,
    });

    return { ok: true, valorTotalCentavos };
  });
}

export async function quitarConsumoPessoaAction(
  pessoaNome: string,
  formaAcerto: FormaAcertoEquipe,
) {
  await exigirAcessoGerenciaOuCaixa();
  const nome = pessoaNome.trim();
  if (!nome) throw new ErroRegra("Pessoa inválida.");
  const pagoEm = new Date();

  await transacaoOperacional(async (transacao) => {
    await transacao.orm.public.ConsumoEquipe
      .where({ pessoaNome: nome, status: "ABERTO" })
      .update({
        status: "PAGO",
        formaAcerto,
        pagoEm,
        sincronizado: false,
        sincronizadoEm: null,
      });
  });

  return { ok: true };
}

export async function excluirConsumoEquipeAction(id: string) {
  await exigirAcessoGerenciaOuCaixa();

  await transacaoOperacional(async (transacao) => {
    const registro = await transacao.orm.public.ConsumoEquipe
      .where({ id })
      .first();
    if (!registro) throw new ErroRegra("Lançamento não encontrado.");
    if (registro.status !== "ABERTO") {
      throw new ErroRegra("Apenas lançamentos em aberto podem ser excluídos.");
    }

    if (registro.produtoId !== null) {
      const produto = await transacao.orm.public.Produto
        .where({ id: registro.produtoId })
        .forNoKeyUpdate()
        .first();
      if (produto?.controlarEstoque) {
        await transacao.orm.public.Produto
          .where({ id: produto.id })
          .update({ estoqueAtual: produto.estoqueAtual + registro.quantidade });
        await transacao.orm.public.MovimentacaoEstoque.create({
          id: randomUUID(),
          produtoId: produto.id,
          tipo: "AJUSTE",
          quantidade: registro.quantidade,
          variacaoEstoque: registro.quantidade,
          observacao: `Estorno consumo equipe: ${registro.pessoaNome}`,
          sincronizado: false,
          sincronizadoEm: null,
        });
      }
    }

    await transacao.orm.public.ConsumoEquipe.where({ id }).delete();
  });

  return { ok: true };
}