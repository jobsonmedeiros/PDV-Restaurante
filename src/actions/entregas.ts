"use server";
import { db } from "@/prisma/db";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { registrarEventoComanda } from "@/infrastructure/database/comandas";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { validarTexto } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";

export type StatusEntrega = "PREPARANDO" | "SAIU_ENTREGA" | "ENTREGUE" | "CANCELADA";
export type FormaPagamentoEntrega = "PIX" | "DINHEIRO" | "CARTAO";

const PADRAO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function inicioDoDiaSaoPaulo(): Date {
  const agoraSp = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return new Date(`${agoraSp}T00:00:00-03:00`);
}

function fimDoDiaSaoPaulo(): Date {
  const agoraSp = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return new Date(`${agoraSp}T23:59:59.999-03:00`);
}

function converterTextoParaDecimos(texto: string): number {
  const limpo = texto.trim().replace(/\./g, "").replace(",", ".");
  const numero = Number(limpo);
  if (!Number.isFinite(numero) || numero <= 0) return 0;
  return Math.round(numero * 10);
}

export interface AcertoMotoboy {
  nomeEntregador: string;
  quantidadeEntregas: number;
  totalTaxasCentavos: number;
  totalPedidosCentavos: number;
  totalDinheiroCentavos: number;
  dinheiroPendenteCentavos: number;
  dinheiroRecebidoCentavos: number;
  totalKmDecimos: number;
  custoGasolinaCentavos: number;
  kmPorLitroDecimos: number;
}

export async function carregarPainelEntregasAction() {
  await exigirSessao(["GERENTE", "CAIXA"]);
  const inicio = inicioDoDiaSaoPaulo();
  const fim = fimDoDiaSaoPaulo();

  const [taxasRaw, entregasRaw, motoboysRaw] = await Promise.all([
    db.orm.public.TaxaEntregaPorBairro.where({ ativa: true }).orderBy((t) => t.bairro.asc()).all(),
    db.orm.public.EntregaPropria.orderBy((e) => e.criadoEm.desc()).all(),
    db.orm.public.Motoboy.where({ ativo: true }).orderBy((m) => m.nome.asc()).all(),
  ]);
  const mapaMotoboys = new Map(motoboysRaw.map((m) => [m.nome.trim().toLowerCase(), m]));

  const entregasDoDia = entregasRaw.filter(
    (e) => e.criadoEm.getTime() >= inicio.getTime() && e.criadoEm.getTime() <= fim.getTime()
  );

  const mapaEntregadores = new Map<string, AcertoMotoboy>();
  const nomesEntregadoresSet = new Set<string>();

  let totalPedidosCentavos = 0;
  let totalTaxasCentavos = 0;
  let totalEntregues = 0;

  for (const m of motoboysRaw) {
    if (m.nome.trim()) nomesEntregadoresSet.add(m.nome.trim());
  }
  for (const e of entregasRaw) {
    if (e.nomeEntregador?.trim()) nomesEntregadoresSet.add(e.nomeEntregador.trim());
  }

  for (const e of entregasDoDia) {
    if (e.status === "CANCELADA") continue;
    totalPedidosCentavos += e.valorItensCentavos;
    totalTaxasCentavos += e.taxaEntregaCentavos;
    if (e.status !== "ENTREGUE") continue;
    totalEntregues += 1;

    const nome = e.nomeEntregador?.trim() || "Não informado";
    const atual = mapaEntregadores.get(nome) ?? {
      nomeEntregador: nome,
      quantidadeEntregas: 0,
      totalTaxasCentavos: 0,
      totalPedidosCentavos: 0,
      totalDinheiroCentavos: 0,
      dinheiroPendenteCentavos: 0,
      dinheiroRecebidoCentavos: 0,
      totalKmDecimos: 0,
      custoGasolinaCentavos: 0,
      kmPorLitroDecimos: mapaMotoboys.get(nome.trim().toLowerCase())?.kmPorLitroDecimos ?? 350,
    };
    atual.quantidadeEntregas += 1;
    atual.totalTaxasCentavos += e.taxaEntregaCentavos;
    atual.totalPedidosCentavos += e.valorTotalCentavos;
    if (e.formaPagamento === "DINHEIRO") {
      atual.totalDinheiroCentavos += e.valorTotalCentavos;
      if (e.dinheiroRecebido) {
        atual.dinheiroRecebidoCentavos += e.valorTotalCentavos;
      } else {
        atual.dinheiroPendenteCentavos += e.valorTotalCentavos;
      }
    }
    if (e.kmRodadosDecimos && e.kmRodadosDecimos > 0) {
      atual.totalKmDecimos += e.kmRodadosDecimos;
      const precoLitro = e.precoGasolinaCentavos ?? 0;
      if (precoLitro > 0 && atual.kmPorLitroDecimos > 0) {
        atual.custoGasolinaCentavos += Math.round(
          (e.kmRodadosDecimos / atual.kmPorLitroDecimos) * precoLitro
        );
      }
    }
    mapaEntregadores.set(nome, atual);
  }

  return {
    dataReferencia: new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    motoboys: motoboysRaw.map((m) => ({
      id: m.id,
      nome: m.nome,
      telefone: m.telefone,
      endereco: m.endereco,
      motoMarca: m.motoMarca,
      motoModelo: m.motoModelo,
      motoPlaca: m.motoPlaca,
      kmPorLitroDecimos: m.kmPorLitroDecimos,
    })),
    taxas: taxasRaw.map((t) => ({ id: t.id, bairro: t.bairro, valorCentavos: t.valorCentavos })),
    entregadoresSugeridos: Array.from(nomesEntregadoresSet).sort((a, b) =>
      a.localeCompare(b, "pt-BR", { sensitivity: "base" })
    ),
    entregas: entregasDoDia.map((e) => ({
      id: e.id,
      clienteNome: e.clienteNome,
      clienteTelefone: e.clienteTelefone,
      endereco: e.endereco,
      bairro: e.bairro,
      descricaoPedido: e.descricaoPedido,
      valorItensCentavos: e.valorItensCentavos,
      taxaEntregaCentavos: e.taxaEntregaCentavos,
      valorTotalCentavos: e.valorTotalCentavos,
      formaPagamento: e.formaPagamento as FormaPagamentoEntrega,
      trocoParaCentavos: e.trocoParaCentavos,
      nomeEntregador: e.nomeEntregador,
      observacao: e.observacao,
      status: e.status as StatusEntrega,
      dinheiroRecebido: Boolean(e.dinheiroRecebido),
      dinheiroRecebidoEm: e.dinheiroRecebidoEm ? e.dinheiroRecebidoEm.toISOString() : null,
      kmRodadosDecimos: e.kmRodadosDecimos ?? null,
      precoGasolinaCentavos: e.precoGasolinaCentavos ?? null,
      criadoEm: e.criadoEm.toISOString(),
    })),
    acertos: Array.from(mapaEntregadores.values()).sort((a, b) =>
      a.nomeEntregador.localeCompare(b.nomeEntregador, "pt-BR", { sensitivity: "base" })
    ),
    resumo: {
      totalEntregasAtivas: entregasDoDia.filter((e) => e.status !== "CANCELADA").length,
      totalEntregues,
      totalPedidosCentavos,
      totalTaxasCentavos,
    },
  };
}

export async function salvarTaxaBairroAction(dados: { bairro: string; valorTexto: string }) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    const bairro = validarTexto(dados.bairro, "bairro", 80);
    const valorCentavos = CalculadoraFinanceira.converterTextoParaCentavos(dados.valorTexto);
    if (!Number.isSafeInteger(valorCentavos) || valorCentavos < 0) {
      throw new ErroRegra("Informe um valor de taxa válido.");
    }
    return transacaoOperacional(async (transacao) => {
      const todas = await transacao.orm.public.TaxaEntregaPorBairro.all();
      const existente = todas.find((t) => t.bairro.trim().toLowerCase() === bairro.toLowerCase());
      if (existente) {
        await transacao.orm.public.TaxaEntregaPorBairro.where({ id: existente.id }).updateAll({
          bairro,
          valorCentavos,
          ativa: true,
        });
      } else {
        await transacao.orm.public.TaxaEntregaPorBairro.create({ bairro, valorCentavos, ativa: true });
      }
      await registrarEventoComanda(transacao, operador.id, "GESTAO_TAXA_ENTREGA", { bairro, valorCentavos });
      return { sucesso: true as const };
    });
  });
}

export async function removerTaxaBairroAction(id: string) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    if (!PADRAO_UUID.test(id)) throw new ErroRegra("Taxa inválida.");
    return transacaoOperacional(async (transacao) => {
      await transacao.orm.public.TaxaEntregaPorBairro.where({ id }).deleteAll();
      await registrarEventoComanda(transacao, operador.id, "GESTAO_TAXA_ENTREGA", { operacao: "EXCLUIR", id });
      return { sucesso: true as const };
    });
  });
}

export async function criarEntregaAction(dados: {
  clienteNome: string;
  clienteTelefone?: string;
  endereco: string;
  bairro: string;
  descricaoPedido: string;
  valorItensTexto: string;
  taxaEntregaTexto: string;
  formaPagamento: FormaPagamentoEntrega;
  trocoParaTexto?: string;
  nomeEntregador?: string;
  observacao?: string;
}) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    const clienteNome = validarTexto(dados.clienteNome, "nome do cliente", 100);
    const endereco = validarTexto(dados.endereco, "endereço", 180);
    const bairro = validarTexto(dados.bairro, "bairro", 80);
    const descricaoPedido = validarTexto(dados.descricaoPedido, "itens do pedido", 300);

    if (!["PIX", "DINHEIRO", "CARTAO"].includes(dados.formaPagamento)) {
      throw new ErroRegra("Forma de pagamento inválida.");
    }

    const valorItensCentavos = CalculadoraFinanceira.converterTextoParaCentavos(dados.valorItensTexto);
    if (!Number.isSafeInteger(valorItensCentavos) || valorItensCentavos <= 0) {
      throw new ErroRegra("Informe o valor dos itens do pedido.");
    }

    const taxaEntregaCentavos = CalculadoraFinanceira.converterTextoParaCentavos(dados.taxaEntregaTexto || "0");
    if (!Number.isSafeInteger(taxaEntregaCentavos) || taxaEntregaCentavos < 0) {
      throw new ErroRegra("Informe uma taxa de entrega válida.");
    }

    const valorTotalCentavos = valorItensCentavos + taxaEntregaCentavos;
    let trocoParaCentavos: number | null = null;
    if (dados.formaPagamento === "DINHEIRO" && dados.trocoParaTexto?.trim()) {
      const troco = CalculadoraFinanceira.converterTextoParaCentavos(dados.trocoParaTexto);
      if (troco < valorTotalCentavos) {
        throw new ErroRegra("O valor para troco deve ser maior ou igual ao total do pedido.");
      }
      trocoParaCentavos = troco;
    }

    const nomeEntregador = dados.nomeEntregador?.trim().slice(0, 80) || null;
    const clienteTelefone = dados.clienteTelefone?.trim().slice(0, 30) || null;
    const observacao = dados.observacao?.trim().slice(0, 200) || null;

    return transacaoOperacional(async (transacao) => {
      const entrega = await transacao.orm.public.EntregaPropria.create({
        clienteNome,
        clienteTelefone,
        endereco,
        bairro,
        descricaoPedido,
        valorItensCentavos,
        taxaEntregaCentavos,
        valorTotalCentavos,
        formaPagamento: dados.formaPagamento,
        trocoParaCentavos,
        nomeEntregador,
        observacao,
        status: "PREPARANDO",
      });
      await registrarEventoComanda(transacao, operador.id, "NOVA_ENTREGA", {
        entregaId: entrega.id,
        bairro,
        valorTotalCentavos,
        taxaEntregaCentavos,
        nomeEntregador,
      });
      return { sucesso: true as const };
    });
  });
}

export async function atualizarStatusEntregaAction(dados: {
  id: string;
  status: StatusEntrega;
  nomeEntregador?: string;
}) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    if (!PADRAO_UUID.test(dados.id)) throw new ErroRegra("Entrega inválida.");
    if (!["PREPARANDO", "SAIU_ENTREGA", "ENTREGUE", "CANCELADA"].includes(dados.status)) {
      throw new ErroRegra("Status inválido.");
    }
    const agora = new Date();
    return transacaoOperacional(async (transacao) => {
      const atual = await transacao.orm.public.EntregaPropria.where({ id: dados.id }).first();
      if (!atual) throw new ErroRegra("Entrega não encontrada.");
      const nomeEntregador = dados.nomeEntregador !== undefined
        ? dados.nomeEntregador.trim().slice(0, 80) || null
        : atual.nomeEntregador;

      await transacao.orm.public.EntregaPropria.where({ id: dados.id }).updateAll({
        status: dados.status,
        nomeEntregador,
        ...(dados.status === "SAIU_ENTREGA" ? { saiuEm: agora } : {}),
        ...(dados.status === "ENTREGUE" ? { entregueEm: agora } : {}),
        ...(dados.status === "CANCELADA" ? { canceladaEm: agora } : {}),
      });
      await registrarEventoComanda(transacao, operador.id, "STATUS_ENTREGA", {
        entregaId: dados.id,
        status: dados.status,
        nomeEntregador,
      });
      return { sucesso: true as const };
    });
  });
}

export async function confirmarDinheiroRecebidoAction(dados: {
  id: string;
  recebido: boolean;
}) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    if (!PADRAO_UUID.test(dados.id)) throw new ErroRegra("Entrega inv?lida.");

    return transacaoOperacional(async (transacao) => {
      const entrega = await transacao.orm.public.EntregaPropria.where({ id: dados.id }).first();
      if (!entrega) throw new ErroRegra("Entrega n?o encontrada.");
      if (entrega.formaPagamento !== "DINHEIRO") {
        throw new ErroRegra("Apenas entregas em Dinheiro exigem confirma??o de recebimento.");
      }
      if (entrega.status === "CANCELADA") {
        throw new ErroRegra("Entrega cancelada n?o pode receber pagamento.");
      }

      await transacao.orm.public.EntregaPropria.where({ id: dados.id }).update({
        dinheiroRecebido: dados.recebido,
        dinheiroRecebidoEm: dados.recebido ? new Date() : null,
      });

      await registrarEventoComanda(transacao, operador.id, "GESTAO_ENTREGA_DINHEIRO", {
        id: dados.id,
        recebido: dados.recebido,
        valorTotalCentavos: entrega.valorTotalCentavos,
      });

      return { sucesso: true as const };
    });
  });
}


export async function salvarMotoboyAction(dados: {
  id?: string;
  nome: string;
  telefone?: string;
  endereco?: string;
  motoMarca?: string;
  motoModelo?: string;
  motoPlaca?: string;
  kmPorLitroTexto: string;
}) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    const nome = validarTexto(dados.nome, "nome do motoboy", 80);
    const kmPorLitroDecimos = converterTextoParaDecimos(dados.kmPorLitroTexto || "35");
    if (kmPorLitroDecimos < 50 || kmPorLitroDecimos > 1000) {
      throw new ErroRegra("Informe um consumo válido entre 5,0 e 100,0 km/L.");
    }

    const campos = {
      nome,
      telefone: dados.telefone?.trim().slice(0, 30) || null,
      endereco: dados.endereco?.trim().slice(0, 180) || null,
      motoMarca: dados.motoMarca?.trim().slice(0, 40) || null,
      motoModelo: dados.motoModelo?.trim().slice(0, 60) || null,
      motoPlaca: dados.motoPlaca?.trim().toUpperCase().slice(0, 12) || null,
      kmPorLitroDecimos,
      ativo: true,
    };

    return transacaoOperacional(async (transacao) => {
      if (dados.id && PADRAO_UUID.test(dados.id)) {
        await transacao.orm.public.Motoboy.where({ id: dados.id }).update(campos);
        await registrarEventoComanda(transacao, operador.id, "GESTAO_MOTOBOY", {
          operacao: "EDITAR",
          id: dados.id,
        });
        return { sucesso: true as const };
      }

      const todos = await transacao.orm.public.Motoboy.all();
      const existente = todos.find((m) => m.nome.trim().toLowerCase() === nome.toLowerCase());
      if (existente) {
        await transacao.orm.public.Motoboy.where({ id: existente.id }).update(campos);
        await registrarEventoComanda(transacao, operador.id, "GESTAO_MOTOBOY", {
          operacao: "REATIVAR_EDITAR",
          id: existente.id,
        });
      } else {
        await transacao.orm.public.Motoboy.create(campos);
        await registrarEventoComanda(transacao, operador.id, "GESTAO_MOTOBOY", {
          operacao: "CRIAR",
          nome,
        });
      }
      return { sucesso: true as const };
    });
  });
}

export async function desativarMotoboyAction(id: string) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    if (!PADRAO_UUID.test(id)) throw new ErroRegra("Motoboy inválido.");
    return transacaoOperacional(async (transacao) => {
      await transacao.orm.public.Motoboy.where({ id }).update({ ativo: false });
      await registrarEventoComanda(transacao, operador.id, "GESTAO_MOTOBOY", {
        operacao: "DESATIVAR",
        id,
      });
      return { sucesso: true as const };
    });
  });
}

export async function atualizarKmEntregaAction(dados: {
  id: string;
  kmRodadosTexto: string;
  precoGasolinaTexto: string;
}) {
  return executarAcao(async () => {
    const operador = await exigirSessao(["GERENTE", "CAIXA"]);
    if (!PADRAO_UUID.test(dados.id)) throw new ErroRegra("Entrega inválida.");
    const kmRodadosDecimos = converterTextoParaDecimos(dados.kmRodadosTexto);
    if (kmRodadosDecimos <= 0 || kmRodadosDecimos > 5000) {
      throw new ErroRegra("Informe uma quilometragem válida (ex.: 8,4).");
    }
    const precoGasolinaCentavos = CalculadoraFinanceira.converterTextoParaCentavos(
      dados.precoGasolinaTexto || "0"
    );
    if (!Number.isSafeInteger(precoGasolinaCentavos) || precoGasolinaCentavos < 0) {
      throw new ErroRegra("Informe um preço de gasolina válido (ex.: 6,19).");
    }

    return transacaoOperacional(async (transacao) => {
      await transacao.orm.public.EntregaPropria.where({ id: dados.id }).update({
        kmRodadosDecimos,
        precoGasolinaCentavos,
      });
      await registrarEventoComanda(transacao, operador.id, "GESTAO_ENTREGA_KM", {
        id: dados.id,
        kmRodadosDecimos,
        precoGasolinaCentavos,
      });
      return { sucesso: true as const };
    });
  });
}
