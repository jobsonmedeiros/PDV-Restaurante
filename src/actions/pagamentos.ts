"use server";

import { db } from "@/prisma/db";
import { obterSessaoAtualAction, validarPinGerenteAction } from "@/actions/autenticacao";
import {
  CalculadoraFinanceira,
  FormaPagamentoEletronico,
  RegistroPagamentoEletronico,
  MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";
import { gerarCodigoDiarioAtomico, listarComandasAbertasPainelAction } from "@/actions/comandas";

export async function obterDadosPdvAction() {
  const config = await db.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
  const categorias = await db.orm.public.CategoriaProduto.where({ ativa: true }).all();
  const produtos = await db.orm.public.Produto.where({ ativo: true, disponivel: true }).all();
  const comandasAbertas = await listarComandasAbertasPainelAction();

  return {
    modoOperacao: (config?.modoOperacao || "COMANDA_PAPEL") as "COMANDA_PAPEL" | "PEDIDOS_SALAO",
    totalMesas: config?.totalMesas || 15,
    categorias: categorias.map((c) => ({ id: c.id, nome: c.nome })),
    produtos: produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      categoriaId: p.categoriaId,
      precoCentavos: p.precoCentavos,
    })),
    comandasAbertas,
  };
}

export async function alterarModoOperacaoAction(
  novoModo: "COMANDA_PAPEL" | "PEDIDOS_SALAO",
  pinGerente: string
): Promise<{ sucesso: boolean; erro?: string }> {
  const validacao = await validarPinGerenteAction(pinGerente);
  if (!validacao.valido || !validacao.gerente) {
    return { sucesso: false, erro: "PIN do Gerente incorreto." };
  }

  await db.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({
    modoOperacao: novoModo,
  });

  await db.orm.public.LogAuditoria.create({
    usuarioId: validacao.gerente.id,
    acao: "ALTERACAO_MODO_OPERACAO",
    detalhes: `Modo alterado para ${novoModo}.`,
  });

  return { sucesso: true };
}

export async function salvarTotalMesasAction(
  novoTotal: number,
  pinGerente: string
): Promise<{ sucesso: boolean; erro?: string }> {
  if (!Number.isInteger(novoTotal) || novoTotal < 1 || novoTotal > 500) {
    return { sucesso: false, erro: "Informe um total de mesas entre 1 e 500." };
  }

  const validacao = await validarPinGerenteAction(pinGerente);
  if (!validacao.valido || !validacao.gerente) {
    return { sucesso: false, erro: "PIN do Gerente incorreto." };
  }

  await db.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({
    totalMesas: novoTotal,
  });

  for (let numero = 1; numero <= novoTotal; numero++) {
    const existe = await db.orm.public.Mesa.where({ numero }).first();
    if (!existe) {
      await db.orm.public.Mesa.create({ numero, ativa: true });
    }
  }

  await db.orm.public.LogAuditoria.create({
    usuarioId: validacao.gerente.id,
    acao: "EDICAO_TOTAL_MESAS",
    detalhes: `Total de mesas atualizado para ${novoTotal}.`,
  });

  return { sucesso: true };
}

export async function criarCategoriaAction(
  nome: string
): Promise<{ sucesso: boolean; categoria?: { id: number; nome: string }; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Sem permissão para criar categorias." };
  }

  const nomeLimpo = nome.trim();
  if (!nomeLimpo) return { sucesso: false, erro: "Informe o nome da categoria." };

  const existente = await db.orm.public.CategoriaProduto.where({ nome: nomeLimpo }).first();
  if (existente) {
    return { sucesso: true, categoria: { id: existente.id, nome: existente.nome } };
  }

  const criada = await db.orm.public.CategoriaProduto.create({
    nome: nomeLimpo,
    ordem: 99,
    ativa: true,
  });

  return { sucesso: true, categoria: { id: criada.id, nome: criada.nome } };
}
export async function criarProdutoAction(dados: {
  nome: string;
  categoriaId: number;
  precoCentavos: number;
}): Promise<{
  sucesso: boolean;
  produto?: { id: number; nome: string; categoriaId: number; precoCentavos: number };
  erro?: string;
}> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Sem permissão para cadastrar produtos." };
  }

  if (!dados.nome.trim() || dados.precoCentavos <= 0) {
    return { sucesso: false, erro: "Nome e preço válido são obrigatórios." };
  }

  const criado = await db.orm.public.Produto.create({
    nome: dados.nome.trim(),
    categoriaId: dados.categoriaId,
    precoCentavos: dados.precoCentavos,
    disponivel: true,
    ativo: true,
  });

  return {
    sucesso: true,
    produto: {
      id: criado.id,
      nome: criado.nome,
      categoriaId: criado.categoriaId,
      precoCentavos: criado.precoCentavos,
    },
  };
}

export async function finalizarVendaPdvAction(dados: {
  modoOperacao: "COMANDA_PAPEL" | "PEDIDOS_SALAO";
  comandaSalaoId?: number;
  numeroComandaPapel?: string;
  numeroMesa: number | null;
  itens: Array<{
    produtoId: number;
    nomeHistorico: string;
    quantidade: number;
    precoUnitarioCentavos: number;
    inseridoPorId: number;
  }>;
  pagamentosEletronicos: RegistroPagamentoEletronico[];
  movimentacoesNotas: MovimentacaoNota[];
}): Promise<{ sucesso: boolean; comandaId?: number; codigoDiario?: string; trocoCentavos?: number; erro?: string }> {
  const sessao = await obterSessaoAtualAction();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "Apenas CAIXA ou GERENTE podem finalizar vendas." };
  }

  const turnoAberto = await db.orm.public.TurnoCaixa.where({ status: "ABERTO" }).first();
  if (!turnoAberto) {
    return { sucesso: false, erro: "Abra um turno no menu 'Turno / Gaveta' antes de fechar vendas." };
  }

  if (dados.itens.length === 0) {
    return { sucesso: false, erro: "Adicione ao menos um item antes de fechar a conta." };
  }

  if (dados.modoOperacao === "COMANDA_PAPEL" && !dados.numeroComandaPapel?.trim()) {
    return { sucesso: false, erro: "Informe o Nº da Comanda de Papel antes de fechar." };
  }

  const totalContaCentavos = dados.itens.reduce(
    (acc, item) => acc + item.precoUnitarioCentavos * item.quantidade,
    0
  );

  const recebidoDinheiro = CalculadoraFinanceira.calcularTotalRecebidoDinheiroCentavos(dados.movimentacoesNotas);
  const devolvidoDinheiro = CalculadoraFinanceira.calcularTotalDevolvidoDinheiroCentavos(dados.movimentacoesNotas);
  if (devolvidoDinheiro > recebidoDinheiro) {
    return { sucesso: false, erro: "Valor devolvido em cédulas não pode ser maior que o valor recebido." };
  }

  const saldoRestante = CalculadoraFinanceira.calcularSaldoRestanteCentavos(
    totalContaCentavos,
    dados.pagamentosEletronicos,
    dados.movimentacoesNotas
  );
  if (saldoRestante > 0) {
    return {
      sucesso: false,
      erro: `Pagamento incompleto: ainda falta ${CalculadoraFinanceira.formatarMoedaBRL(saldoRestante)}.`,
    };
  }

  const trocoCentavos = CalculadoraFinanceira.calcularTrocoCentavos(
    totalContaCentavos,
    dados.pagamentosEletronicos,
    dados.movimentacoesNotas
  );

  let comandaIdFinal: number;
  let codigoDiarioFinal: string;

  if (dados.modoOperacao === "PEDIDOS_SALAO" && dados.comandaSalaoId) {
    const comandaExistente = await db.orm.public.Comanda.where({ id: dados.comandaSalaoId }).first();
    if (!comandaExistente) {
      return { sucesso: false, erro: "Comanda do salão não encontrada." };
    }
    comandaIdFinal = comandaExistente.id;
    codigoDiarioFinal = comandaExistente.codigoDiario;

    await db.orm.public.Comanda.where({ id: comandaIdFinal }).update({
      status: "FECHADA",
      valorTotalCentavos: totalContaCentavos,
      fechadaEm: new Date(),
    });
  } else {
    let mesaId: number | null = null;
    if (dados.numeroMesa !== null) {
      const mesa = await db.orm.public.Mesa.where({ numero: dados.numeroMesa }).first();
      mesaId = mesa ? mesa.id : null;
    }

    codigoDiarioFinal = await gerarCodigoDiarioAtomico();
    const novaComanda = await db.orm.public.Comanda.create({
      codigoDiario: codigoDiarioFinal,
      numeroComandaPapel: dados.numeroComandaPapel?.trim() || null,
      mesaId,
      turnoId: turnoAberto.id,
      criadoPorId: sessao.id,
      nomeResponsavel: dados.numeroMesa ? `Mesa ${dados.numeroMesa}` : `Comanda #${dados.numeroComandaPapel?.trim()}`,
      status: "FECHADA",
      valorTotalCentavos: totalContaCentavos,
      fechadaEm: new Date(),
    });

    comandaIdFinal = novaComanda.id;

    for (const item of dados.itens) {
      await db.orm.public.ItemComanda.create({
        comandaId: comandaIdFinal,
        produtoId: item.produtoId,
        nomeHistorico: item.nomeHistorico,
        quantidade: item.quantidade,
        precoUnitarioCentavos: item.precoUnitarioCentavos,
        subtotalCentavos: item.precoUnitarioCentavos * item.quantidade,
        entregue: true,
        cancelado: false,
        autorId: item.inseridoPorId || sessao.id,
      });
    }
  }

  // Persistir pagamentos eletrônicos (PIX, DEBITO, CREDITO)
  for (const pg of dados.pagamentosEletronicos) {
    await db.orm.public.Pagamento.create({
      comandaId: comandaIdFinal,
      turnoId: turnoAberto.id,
      forma: pg.forma as FormaPagamentoEletronico,
      valorCentavos: pg.valorCentavos,
      confirmadoManualmente: true,
    });
  }

  // Persistir pagamento em DINHEIRO (valor líquido que ficou no caixa) + eventos de cédula
  const liquidoDinheiro = recebidoDinheiro - devolvidoDinheiro;
  if (dados.movimentacoesNotas.length > 0) {
    const pagDinheiro = await db.orm.public.Pagamento.create({
      comandaId: comandaIdFinal,
      turnoId: turnoAberto.id,
      forma: "DINHEIRO",
      valorCentavos: Math.max(0, liquidoDinheiro),
      confirmadoManualmente: true,
    });

    for (const mov of dados.movimentacoesNotas) {
      await db.orm.public.EventoCedula.create({
        pagamentoId: pagDinheiro.id,
        tipo: mov.tipo,
        valorCentavos: mov.valorCentavos,
      });
    }
  }

  return {
    sucesso: true,
    comandaId: comandaIdFinal,
    codigoDiario: codigoDiarioFinal,
    trocoCentavos,
  };
}
