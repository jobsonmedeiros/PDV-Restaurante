"use server";

import { randomUUID } from "node:crypto";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { registrarEventoComanda } from "@/infrastructure/database/comandas";
import { registrarMovimentacaoEstoque } from "@/infrastructure/database/movimentacoesEstoque";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { db } from "@/prisma/db";

export type FormaAcertoEquipe = "DESCONTO_SALARIO" | "PIX" | "DINHEIRO";
export type FiltroStatusConsumo = "ABERTO" | "PAGO" | "TODOS";

const FORMAS_ACERTO_VALIDAS: readonly FormaAcertoEquipe[] = [
  "DESCONTO_SALARIO",
  "PIX",
  "DINHEIRO",
];
const FILTROS_VALIDOS: readonly FiltroStatusConsumo[] = ["ABERTO", "PAGO", "TODOS"];
const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_INT_PG = 2147483647;
const LIMITE_NOME_PESSOA = 100;
const LIMITE_DESCRICAO_MANUAL = 120;
const LIMITE_OBSERVACAO = 300;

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

function normalizarEspacos(nome: string): string {
  return nome.trim().replace(/\s+/g, " ");
}

function chavePessoa(nome: string): string {
  return normalizarEspacos(nome).toLocaleLowerCase("pt-BR");
}

function observacaoBaixaEstoque(consumoId: string, pessoaNome: string): string {
  return `Consumo equipe [${consumoId}]: ${pessoaNome}`;
}

function observacaoEstornoEstoque(consumoId: string, pessoaNome: string): string {
  return `Estorno consumo equipe [${consumoId}]: ${pessoaNome}`;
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
) {
  return executarAcao(async () => {
    await exigirAcessoGerenciaOuCaixa();
    if (!FILTROS_VALIDOS.includes(filtro)) {
      throw new ErroRegra("Filtro de status inválido.");
    }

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

    const nomesCanonicos = new Map<string, string>();
    for (const u of usuariosRaw) {
      const nome = normalizarEspacos(u.nome);
      if (!nome) continue;
      const chave = chavePessoa(nome);
      if (!nomesCanonicos.has(chave)) nomesCanonicos.set(chave, nome);
    }
    for (const r of todosRegistrosRaw) {
      const nome = normalizarEspacos(r.pessoaNome);
      if (!nome) continue;
      const chave = chavePessoa(nome);
      if (!nomesCanonicos.has(chave)) nomesCanonicos.set(chave, nome);
    }

    const mapaResumos = new Map<string, ResumoPessoaConsumo>();
    let totalGeralAbertoCentavos = 0;
    let totalItensAbertos = 0;

    for (const r of todosRegistrosRaw) {
      const chave = chavePessoa(r.pessoaNome);
      const nomeExibicao = nomesCanonicos.get(chave) ?? normalizarEspacos(r.pessoaNome);
      const atual = mapaResumos.get(chave) ?? {
        pessoaNome: nomeExibicao,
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

    const dados: DadosConsumoEquipe = {
      produtos: produtosRaw.map((p) => ({
        id: p.id,
        nome: p.nome,
        precoCentavos: p.precoCentavos,
        controlarEstoque: p.controlarEstoque,
        estoqueAtual: p.estoqueAtual,
      })),
      pessoasSugeridas: [...nomesCanonicos.values()].sort((a, b) => a.localeCompare(b, "pt-BR")),
      registros: filtrados.map((r) => ({
        id: r.id,
        pessoaNome: nomesCanonicos.get(chavePessoa(r.pessoaNome)) ?? r.pessoaNome,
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

    return { sucesso: true as const, dados };
  });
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
  return executarAcao(async () => {
    const operador = await exigirAcessoGerenciaOuCaixa();

    const pessoaNomeInformado = normalizarEspacos(
      validarTexto(entrada.pessoaNome, "o nome da pessoa", LIMITE_NOME_PESSOA),
    );
    if (pessoaNomeInformado.length < 2) {
      throw new ErroRegra("Informe o nome da pessoa (entre 2 e 100 caracteres).");
    }

    validarInteiro(entrada.quantidade, "Quantidade", 1, 99);
    validarInteiro(entrada.descontoPercentual, "Desconto", 0, 100);
    if (entrada.produtoId !== null) {
      validarInteiro(entrada.produtoId, "Produto");
    }

    const observacao = entrada.observacao?.trim()
      ? validarTexto(entrada.observacao, "a observação", LIMITE_OBSERVACAO)
      : null;

    return transacaoOperacional(async (transacao) => {
      const chaveInformada = chavePessoa(pessoaNomeInformado);
      const [usuariosAtivos, consumosExistentes] = await Promise.all([
        transacao.orm.public.Usuario.select("nome").all(),
        transacao.orm.public.ConsumoEquipe.select("pessoaNome").all(),
      ]);
      const nomeExistente =
        usuariosAtivos.find((u) => chavePessoa(u.nome) === chaveInformada)?.nome
        ?? consumosExistentes.find((c) => chavePessoa(c.pessoaNome) === chaveInformada)?.pessoaNome;
      const pessoaNome = nomeExistente ? normalizarEspacos(nomeExistente) : pessoaNomeInformado;

      let produtoId: number | null = null;
      let descricaoItem = "";
      let precoUnitarioCentavos = 0;

      if (entrada.produtoId !== null) {
        const produto = await transacao.orm.public.Produto
          .where({ id: entrada.produtoId })
          .first();
        if (!produto) throw new ErroRegra("Produto não encontrado.");
        produtoId = produto.id;
        descricaoItem = produto.nome;
        precoUnitarioCentavos = produto.precoCentavos;
      } else {
        descricaoItem = normalizarEspacos(
          validarTexto(entrada.descricaoManual, "o nome do item", LIMITE_DESCRICAO_MANUAL),
        );
        if (descricaoItem.length < 2) {
          throw new ErroRegra("Informe o nome do item (entre 2 e 120 caracteres).");
        }
        validarInteiro(entrada.precoManualCentavos, "Preço", 1, MAX_INT_PG);
        precoUnitarioCentavos = entrada.precoManualCentavos;
      }

      const brutoCentavos = precoUnitarioCentavos * entrada.quantidade;
      validarInteiro(brutoCentavos, "Valor total do item", 1, MAX_INT_PG);
      const descontoCentavos = Math.round((brutoCentavos * entrada.descontoPercentual) / 100);
      const valorTotalCentavos = Math.max(0, brutoCentavos - descontoCentavos);
      const consumoId = randomUUID();

      if (produtoId !== null) {
        await registrarMovimentacaoEstoque(transacao, {
          produtoId,
          tipo: "SAIDA_VENDA",
          quantidade: entrada.quantidade,
          variacaoEstoque: -entrada.quantidade,
          observacao: observacaoBaixaEstoque(consumoId, pessoaNome),
          somenteProdutosControlados: true,
        });
      }

      await transacao.orm.public.ConsumoEquipe.create({
        id: consumoId,
        pessoaNome,
        produtoId,
        descricaoItem,
        quantidade: entrada.quantidade,
        precoUnitarioCentavos,
        descontoPercentual: entrada.descontoPercentual,
        descontoCentavos,
        valorTotalCentavos,
        observacao,
        status: "ABERTO",
        formaAcerto: null,
        pagoEm: null,
        sincronizado: false,
        sincronizadoEm: null,
      });

      await registrarEventoComanda(transacao, operador.id, "REGISTRO_CONSUMO_EQUIPE", {
        consumoId,
        pessoaNome,
        produtoId,
        descricaoItem,
        quantidade: entrada.quantidade,
        descontoPercentual: entrada.descontoPercentual,
        valorTotalCentavos,
      });

      return { sucesso: true as const, valorTotalCentavos };
    });
  });
}

export async function quitarConsumoPessoaAction(
  pessoaNome: string,
  formaAcerto: FormaAcertoEquipe,
) {
  return executarAcao(async () => {
    const operador = await exigirAcessoGerenciaOuCaixa();
    const nome = normalizarEspacos(
      validarTexto(pessoaNome, "o nome da pessoa", LIMITE_NOME_PESSOA),
    );
    if (!FORMAS_ACERTO_VALIDAS.includes(formaAcerto)) {
      throw new ErroRegra("Forma de acerto inválida.");
    }
    const chaveAlvo = chavePessoa(nome);
    const pagoEm = new Date();

    return transacaoOperacional(async (transacao) => {
      const abertos = await transacao.orm.public.ConsumoEquipe
        .where({ status: "ABERTO" })
        .all();
      const alvo = abertos.filter((r) => chavePessoa(r.pessoaNome) === chaveAlvo);
      if (!alvo.length) {
        throw new ErroRegra("Não há lançamentos em aberto para esta pessoa.");
      }

      const ids = alvo.map((r) => r.id);
      const totalCentavos = alvo.reduce((soma, r) => soma + r.valorTotalCentavos, 0);

      await transacao.orm.public.ConsumoEquipe
        .where((c) => c.id.in(ids))
        .updateAll({
          status: "PAGO",
          formaAcerto,
          pagoEm,
          sincronizado: false,
          sincronizadoEm: null,
        });

      await registrarEventoComanda(transacao, operador.id, "QUITACAO_CONSUMO_EQUIPE", {
        pessoaNome: alvo[0].pessoaNome,
        formaAcerto,
        quantidadeLancamentos: ids.length,
        totalCentavos,
        consumoIds: ids,
      });

      return { sucesso: true as const, quantidadeQuitada: ids.length };
    });
  });
}

export async function excluirConsumoEquipeAction(id: string) {
  return executarAcao(async () => {
    const operador = await exigirAcessoGerenciaOuCaixa();
    if (typeof id !== "string" || !REGEX_UUID.test(id)) {
      throw new ErroRegra("Identificador de lançamento inválido.");
    }

    return transacaoOperacional(async (transacao) => {
      const registro = await transacao.orm.public.ConsumoEquipe
        .where({ id })
        .first();
      if (!registro) throw new ErroRegra("Lançamento não encontrado.");
      if (registro.status !== "ABERTO") {
        throw new ErroRegra("Apenas lançamentos em aberto podem ser excluídos.");
      }

      let estoqueEstornado = false;
      if (registro.produtoId !== null) {
        const baixaExistente = await transacao.orm.public.MovimentacaoEstoque
          .where({
            produtoId: registro.produtoId,
            tipo: "SAIDA_VENDA",
            observacao: observacaoBaixaEstoque(registro.id, registro.pessoaNome),
          })
          .first();

        if (baixaExistente) {
          await registrarMovimentacaoEstoque(transacao, {
            produtoId: registro.produtoId,
            tipo: "AJUSTE",
            quantidade: registro.quantidade,
            variacaoEstoque: registro.quantidade,
            observacao: observacaoEstornoEstoque(registro.id, registro.pessoaNome),
          });
          estoqueEstornado = true;
        }
      }

      await transacao.orm.public.ConsumoEquipe.where({ id }).delete();

      await registrarEventoComanda(transacao, operador.id, "EXCLUSAO_CONSUMO_EQUIPE", {
        consumoId: registro.id,
        pessoaNome: registro.pessoaNome,
        produtoId: registro.produtoId,
        descricaoItem: registro.descricaoItem,
        quantidade: registro.quantidade,
        valorTotalCentavos: registro.valorTotalCentavos,
        estoqueEstornado,
      });

      return { sucesso: true as const };
    });
  });
}
