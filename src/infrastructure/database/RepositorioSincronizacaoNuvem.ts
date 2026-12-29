import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type {
  RepositorioSincronizacaoNuvemPort,
  ResultadoSincronizacaoNuvem,
  StatusSincronizacaoNuvem,
} from "@/application/use-cases/SincronizarNuvemUseCase";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { exigirSessao } from "@/infrastructure/security/sessao";
import type { Models } from "@/prisma/contract.d.js";
import { db } from "@/prisma/db";
import { obterClienteNuvem } from "@/prisma/dbNuvem";
import { transacaoOperacional, type Transacao } from "./transacao";

type ClienteNuvem = NonNullable<ReturnType<typeof obterClienteNuvem>>;
type ClienteNuvemOuTransacao = ClienteNuvem | Transacao;
type DadosComanda = Pick<Models.public_Comanda,
  | "id" | "codigoDiario" | "numeroComandaPapel" | "mesaId" | "turnoId" | "criadoPorId"
  | "nomeResponsavel" | "status" | "valorTotalCentavos" | "abertaEm" | "fechadaEm"
  | "versao" | "chaveOperacao" | "resumoOperacao" | "trocoCentavos"
>;
type DadosItem = Pick<Models.public_ItemComanda,
  | "id" | "comandaId" | "produtoId" | "nomeHistorico" | "quantidade" | "precoUnitarioCentavos"
  | "subtotalCentavos" | "observacao" | "entregue" | "cancelado" | "autorId" | "autorNome"
  | "entreguePorId" | "quantidadeEntregue" | "entregueEm" | "canceladoPorId" | "criadoEm"
>;
type DadosPagamento = Pick<Models.public_Pagamento,
  | "id" | "comandaId" | "turnoId" | "forma" | "valorCentavos" | "confirmadoManualmente" | "criadoEm"
>;
type DadosEventoCedula = Pick<Models.public_EventoCedula,
  "id" | "pagamentoId" | "tipo" | "valorCentavos" | "criadoEm"
>;
type DadosCategoria = Pick<Models.public_CategoriaProduto, "id" | "nome" | "ordem" | "ativa">;
type DadosMesa = Pick<Models.public_Mesa, "id" | "numero" | "ativa">;
type DadosTurno = Pick<Models.public_TurnoCaixa,
  "id" | "operadorId" | "abertoEm" | "fechadoEm" | "saldoInicialCentavos" | "saldoFinalCentavos" | "status"
>;
type DadosProduto = Pick<Models.public_Produto,
  | "id" | "nome" | "categoriaId" | "codigoRapido" | "precoCentavos" | "disponivel" | "ativo"
  | "criadoEm" | "controlarEstoque" | "estoqueMinimo" | "descricaoEmbalagem" | "imagemUrl"
>;
type DadosMovimentacao = Pick<Models.public_MovimentacaoEstoque,
  | "id" | "produtoId" | "tipo" | "quantidade" | "variacaoEstoque" | "observacao" | "criadoEm"
>;
type DadosConsumoEquipe = Pick<Models.public_ConsumoEquipe,
  | "id" | "pessoaNome" | "produtoId" | "descricaoItem" | "quantidade"
  | "precoUnitarioCentavos" | "descontoPercentual" | "descontoCentavos" | "valorTotalCentavos"
  | "observacao" | "status" | "formaAcerto" | "criadoEm" | "pagoEm"
>;
type DadosComandaComRelacoes = DadosComanda & {
  itens: DadosItem[];
  pagamentos: (DadosPagamento & { eventosCedula: DadosEventoCedula[] })[];
};

const LIMITE_LOTE = 100;

function exigirCompatibilidade(condicao: boolean, mensagem: string): void {
  if (!condicao) throw new ErroRegra(mensagem);
}

function obterVariacao(movimentacao: DadosMovimentacao): number {
  exigirCompatibilidade(
    Number.isSafeInteger(movimentacao.quantidade) && movimentacao.quantidade > 0,
    `A movimentação ${movimentacao.id} possui quantidade inválida.`,
  );
  if (movimentacao.variacaoEstoque !== null) {
    const variacao = movimentacao.variacaoEstoque;
    exigirCompatibilidade(
      Number.isSafeInteger(variacao)
        && variacao !== 0
        && Math.abs(variacao) === movimentacao.quantidade
        && (movimentacao.tipo === "AJUSTE"
          || (movimentacao.tipo === "ENTRADA" ? variacao > 0 : variacao < 0)),
      `A movimentação ${movimentacao.id} possui uma variação de estoque incompatível.`,
    );
    return variacao;
  }
  if (movimentacao.tipo === "ENTRADA") return movimentacao.quantidade;
  if (movimentacao.tipo === "SAIDA_VENDA") return -movimentacao.quantidade;
  throw new ErroRegra(`A movimentação ${movimentacao.id} não informa o sinal do ajuste de estoque.`);
}

function mesmaMovimentacao(a: DadosMovimentacao, b: DadosMovimentacao): boolean {
  return a.produtoId === b.produtoId
    && a.tipo === b.tipo
    && a.quantidade === b.quantidade
    && obterVariacao(a) === obterVariacao(b)
    && a.observacao === b.observacao
    && a.criadoEm.getTime() === b.criadoEm.getTime();
}

function exigirSaldoSeguro(saldo: number, variacao: number, produtoId: number): number {
  const resultado = saldo + variacao;
  exigirCompatibilidade(
    Number.isSafeInteger(resultado),
    `A movimentação do produto ${produtoId} ultrapassa o limite numérico permitido.`,
  );
  return resultado;
}

async function buscarDependencias(
  comandas: readonly DadosComandaComRelacoes[],
  movimentacoes: readonly DadosMovimentacao[],
  consumos: readonly DadosConsumoEquipe[],
) {
  const idsProdutos = new Set<number>(movimentacoes.map((item) => item.produtoId));
  for (const consumo of consumos) {
    if (consumo.produtoId !== null) idsProdutos.add(consumo.produtoId);
  }
  const idsTurnos = new Set<number>();
  const idsMesas = new Set<number>();
  const idsUsuarios = new Set<number>();

  for (const comanda of comandas) {
    idsTurnos.add(comanda.turnoId);
    idsUsuarios.add(comanda.criadoPorId);
    if (comanda.mesaId !== null) idsMesas.add(comanda.mesaId);
    for (const item of comanda.itens) {
      idsProdutos.add(item.produtoId);
      idsUsuarios.add(item.autorId);
      if (item.entreguePorId !== null) idsUsuarios.add(item.entreguePorId);
      if (item.canceladoPorId !== null) idsUsuarios.add(item.canceladoPorId);
    }
    for (const pagamento of comanda.pagamentos) idsTurnos.add(pagamento.turnoId);
  }

  const produtos = idsProdutos.size
    ? await db.orm.public.Produto.where((produto) => produto.id.in([...idsProdutos])).all()
    : [];
  const idsCategorias = new Set(produtos.map((produto) => produto.categoriaId));
  const [categorias, turnos, mesas] = await Promise.all([
    idsCategorias.size
      ? db.orm.public.CategoriaProduto.where((categoria) => categoria.id.in([...idsCategorias])).all()
      : Promise.resolve([]),
    idsTurnos.size
      ? db.orm.public.TurnoCaixa.where((turno) => turno.id.in([...idsTurnos])).all()
      : Promise.resolve([]),
    idsMesas.size
      ? db.orm.public.Mesa.where((mesa) => mesa.id.in([...idsMesas])).all()
      : Promise.resolve([]),
  ]);
  for (const turno of turnos) idsUsuarios.add(turno.operadorId);
  const usuarios = idsUsuarios.size
    ? await db.orm.public.Usuario
      .where((usuario) => usuario.id.in([...idsUsuarios]))
      .select("id", "nome", "perfil", "ativo", "criadoEm")
      .all()
    : [];

  exigirCompatibilidade(produtos.length === idsProdutos.size, "Há produto ausente no banco local durante a sincronização.");
  exigirCompatibilidade(categorias.length === idsCategorias.size, "Há categoria ausente no banco local durante a sincronização.");
  exigirCompatibilidade(turnos.length === idsTurnos.size, "Há turno ausente no banco local durante a sincronização.");
  exigirCompatibilidade(mesas.length === idsMesas.size, "Há mesa ausente no banco local durante a sincronização.");
  exigirCompatibilidade(usuarios.length === idsUsuarios.size, "Há usuário ausente no banco local durante a sincronização.");

  return { produtos, categorias, turnos, mesas, usuarios };
}

async function aplicarMovimentacao(transacao: Transacao, movimentacao: DadosMovimentacao, sincronizado: boolean) {
  const produto = await transacao.orm.public.Produto
    .where({ id: movimentacao.produtoId }).forNoKeyUpdate().first();
  if (!produto) throw new ErroRegra(`Produto ${movimentacao.produtoId} não encontrado ao aplicar movimentação.`);
  const variacaoEstoque = obterVariacao(movimentacao);
  const estoqueAtual = exigirSaldoSeguro(produto.estoqueAtual, variacaoEstoque, produto.id);
  await transacao.orm.public.Produto.where({ id: produto.id }).update({ estoqueAtual });
  await transacao.orm.public.MovimentacaoEstoque.create({
    id: movimentacao.id,
    produtoId: movimentacao.produtoId,
    tipo: movimentacao.tipo,
    quantidade: movimentacao.quantidade,
    variacaoEstoque,
    observacao: movimentacao.observacao,
    criadoEm: movimentacao.criadoEm,
    sincronizado,
    sincronizadoEm: sincronizado ? new Date() : null,
  });
}

async function atualizarSequencia(transacao: Transacao, tabela:
  | "CategoriaProduto" | "Mesa" | "Usuario" | "TurnoCaixa" | "Produto"
  | "Comanda" | "ItemComanda" | "Pagamento" | "EventoCedula") {
  const retorno = { valor: "pg/int4@1" as const };
  switch (tabela) {
    case "CategoriaProduto":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."CategoriaProduto"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."CategoriaProduto"`.returnsRow(retorno).build());
      return;
    case "Mesa":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."Mesa"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."Mesa"`.returnsRow(retorno).build());
      return;
    case "Usuario":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."Usuario"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."Usuario"`.returnsRow(retorno).build());
      return;
    case "TurnoCaixa":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."TurnoCaixa"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."TurnoCaixa"`.returnsRow(retorno).build());
      return;
    case "Produto":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."Produto"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."Produto"`.returnsRow(retorno).build());
      return;
    case "Comanda":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."Comanda"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."Comanda"`.returnsRow(retorno).build());
      return;
    case "ItemComanda":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."ItemComanda"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."ItemComanda"`.returnsRow(retorno).build());
      return;
    case "Pagamento":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."Pagamento"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."Pagamento"`.returnsRow(retorno).build());
      return;
    case "EventoCedula":
      await transacao.query(transacao.raw.sql`SELECT setval(pg_get_serial_sequence('"public"."EventoCedula"', 'id'), COALESCE(MAX("id"), 1), COUNT(*) > 0)::integer AS "valor" FROM "public"."EventoCedula"`.returnsRow(retorno).build());
  }
}

async function sincronizarCategoria(cliente: ClienteNuvemOuTransacao, categoria: DadosCategoria) {
  const mesmaNome = await cliente.orm.public.CategoriaProduto.where({ nome: categoria.nome }).first();
  exigirCompatibilidade(!mesmaNome || mesmaNome.id === categoria.id,
    `A categoria "${categoria.nome}" já existe com outro identificador na nuvem.`);
  await cliente.orm.public.CategoriaProduto.where({ id: categoria.id }).upsert({
    create: { id: categoria.id, nome: categoria.nome, ordem: categoria.ordem, ativa: categoria.ativa },
    update: { nome: categoria.nome, ordem: categoria.ordem, ativa: categoria.ativa },
  });
}

async function sincronizarMesa(cliente: ClienteNuvemOuTransacao, mesa: DadosMesa) {
  const mesmaNumero = await cliente.orm.public.Mesa.where({ numero: mesa.numero }).first();
  exigirCompatibilidade(!mesmaNumero || mesmaNumero.id === mesa.id,
    `O número da mesa ${mesa.numero} já pertence a outro identificador na nuvem.`);
  await cliente.orm.public.Mesa.where({ id: mesa.id }).upsert({
    create: { id: mesa.id, numero: mesa.numero, ativa: mesa.ativa },
    update: { numero: mesa.numero, ativa: mesa.ativa },
  });
}

async function sincronizarUsuario(
  cliente: ClienteNuvemOuTransacao,
  usuario: Pick<Models.public_Usuario, "id" | "nome" | "perfil" | "criadoEm">,
) {
  const existente = await cliente.orm.public.Usuario.where({ id: usuario.id }).first();
  exigirCompatibilidade(!existente || (existente.nome === usuario.nome && existente.perfil === usuario.perfil),
    `Colisão de identidade no usuário ${usuario.id}.`);
  if (existente) return;
  await cliente.orm.public.Usuario.where({ id: usuario.id }).upsert({
    create: {
      id: usuario.id,
      nome: usuario.nome,
      perfil: usuario.perfil,
      pinHash: await bcrypt.hash(randomBytes(32).toString("hex"), 12),
      ativo: false,
      criadoEm: usuario.criadoEm,
    },
    update: { nome: usuario.nome, perfil: usuario.perfil },
  });
}

async function sincronizarTurno(cliente: ClienteNuvemOuTransacao, turno: DadosTurno) {
  const existente = await cliente.orm.public.TurnoCaixa.where({ id: turno.id }).first();
  exigirCompatibilidade(!existente
    || (existente.operadorId === turno.operadorId && existente.abertoEm.getTime() === turno.abertoEm.getTime()),
  `Colisão de identidade no turno ${turno.id}.`);
  await cliente.orm.public.TurnoCaixa.where({ id: turno.id }).upsert({
    create: {
      id: turno.id,
      operadorId: turno.operadorId,
      saldoInicialCentavos: turno.saldoInicialCentavos,
      saldoFinalCentavos: turno.saldoFinalCentavos,
      status: turno.status,
      abertoEm: turno.abertoEm,
      fechadoEm: turno.fechadoEm,
    },
    update: {
      saldoInicialCentavos: turno.saldoInicialCentavos,
      saldoFinalCentavos: turno.saldoFinalCentavos,
      status: turno.status,
      fechadoEm: turno.fechadoEm,
    },
  });
}

async function sincronizarProduto(cliente: ClienteNuvemOuTransacao, produto: DadosProduto) {
  if (produto.codigoRapido !== null) {
    const mesmoCodigo = await cliente.orm.public.Produto.where({ codigoRapido: produto.codigoRapido }).first();
    exigirCompatibilidade(!mesmoCodigo || mesmoCodigo.id === produto.id,
      `O código rápido "${produto.codigoRapido}" pertence a outro produto na nuvem.`);
  }
  await cliente.orm.public.Produto.where({ id: produto.id }).upsert({
    create: {
      id: produto.id,
      nome: produto.nome,
      categoriaId: produto.categoriaId,
      codigoRapido: produto.codigoRapido,
      precoCentavos: produto.precoCentavos,
      disponivel: produto.disponivel,
      ativo: produto.ativo,
      criadoEm: produto.criadoEm,
      controlarEstoque: produto.controlarEstoque,
      estoqueMinimo: produto.estoqueMinimo,
      descricaoEmbalagem: produto.descricaoEmbalagem,
      imagemUrl: produto.imagemUrl,
    },
    update: {
      nome: produto.nome,
      categoriaId: produto.categoriaId,
      codigoRapido: produto.codigoRapido,
      precoCentavos: produto.precoCentavos,
      disponivel: produto.disponivel,
      ativo: produto.ativo,
      controlarEstoque: produto.controlarEstoque,
      estoqueMinimo: produto.estoqueMinimo,
      descricaoEmbalagem: produto.descricaoEmbalagem,
      imagemUrl: produto.imagemUrl,
    },
  });
}

async function sincronizarComanda(cliente: ClienteNuvemOuTransacao, comanda: DadosComandaComRelacoes) {
  const existente = await cliente.orm.public.Comanda.where({ id: comanda.id }).first();
  exigirCompatibilidade(!existente
    || (existente.codigoDiario === comanda.codigoDiario
      && existente.turnoId === comanda.turnoId
      && existente.criadoPorId === comanda.criadoPorId
      && existente.chaveOperacao === comanda.chaveOperacao),
  `Colisão de identidade na comanda ${comanda.id}.`);
  const mesmoCodigo = await cliente.orm.public.Comanda.where({ codigoDiario: comanda.codigoDiario }).first();
  exigirCompatibilidade(!mesmoCodigo || mesmoCodigo.id === comanda.id,
    `O código diário ${comanda.codigoDiario} já pertence a outra comanda na nuvem.`);
  if (comanda.chaveOperacao !== null) {
    const mesmaOperacao = await cliente.orm.public.Comanda.where({ chaveOperacao: comanda.chaveOperacao }).first();
    exigirCompatibilidade(!mesmaOperacao || mesmaOperacao.id === comanda.id,
      `A chave da comanda ${comanda.id} já pertence a outra comanda na nuvem.`);
  }

  await cliente.orm.public.Comanda.where({ id: comanda.id }).upsert({
    create: {
      id: comanda.id,
      codigoDiario: comanda.codigoDiario,
      numeroComandaPapel: comanda.numeroComandaPapel,
      mesaId: comanda.mesaId,
      turnoId: comanda.turnoId,
      criadoPorId: comanda.criadoPorId,
      nomeResponsavel: comanda.nomeResponsavel,
      status: comanda.status,
      valorTotalCentavos: comanda.valorTotalCentavos,
      abertaEm: comanda.abertaEm,
      fechadaEm: comanda.fechadaEm,
      versao: comanda.versao,
      chaveOperacao: comanda.chaveOperacao,
      resumoOperacao: comanda.resumoOperacao,
      trocoCentavos: comanda.trocoCentavos,
      sincronizado: true,
      sincronizadoEm: new Date(),
    },
    update: {
      numeroComandaPapel: comanda.numeroComandaPapel,
      mesaId: comanda.mesaId,
      nomeResponsavel: comanda.nomeResponsavel,
      status: comanda.status,
      valorTotalCentavos: comanda.valorTotalCentavos,
      fechadaEm: comanda.fechadaEm,
      versao: comanda.versao,
      resumoOperacao: comanda.resumoOperacao,
      trocoCentavos: comanda.trocoCentavos,
      sincronizado: true,
      sincronizadoEm: new Date(),
    },
  });

  for (const item of comanda.itens) {
    const existenteItem = await cliente.orm.public.ItemComanda.where({ id: item.id }).first();
    exigirCompatibilidade(!existenteItem
      || (existenteItem.comandaId === item.comandaId
        && existenteItem.produtoId === item.produtoId
        && existenteItem.quantidade === item.quantidade
        && existenteItem.nomeHistorico === item.nomeHistorico
        && existenteItem.precoUnitarioCentavos === item.precoUnitarioCentavos
        && existenteItem.subtotalCentavos === item.subtotalCentavos
        && existenteItem.autorId === item.autorId),
    `Colisão de identidade no item ${item.id}.`);
    await cliente.orm.public.ItemComanda.where({ id: item.id }).upsert({
      create: {
        id: item.id,
        comandaId: item.comandaId,
        produtoId: item.produtoId,
        nomeHistorico: item.nomeHistorico,
        quantidade: item.quantidade,
        precoUnitarioCentavos: item.precoUnitarioCentavos,
        subtotalCentavos: item.subtotalCentavos,
        observacao: item.observacao,
        entregue: item.entregue,
        cancelado: item.cancelado,
        autorId: item.autorId,
        autorNome: item.autorNome,
        entreguePorId: item.entreguePorId,
        quantidadeEntregue: item.quantidadeEntregue,
        entregueEm: item.entregueEm,
        canceladoPorId: item.canceladoPorId,
        criadoEm: item.criadoEm,
      },
      update: {
        entregue: item.entregue,
        cancelado: item.cancelado,
        quantidadeEntregue: item.quantidadeEntregue,
        entregueEm: item.entregueEm,
        entreguePorId: item.entreguePorId,
        canceladoPorId: item.canceladoPorId,
      },
    });
  }

  for (const pagamento of comanda.pagamentos) {
    const existentePagamento = await cliente.orm.public.Pagamento.where({ id: pagamento.id }).first();
    exigirCompatibilidade(!existentePagamento
      || (existentePagamento.comandaId === pagamento.comandaId
        && existentePagamento.turnoId === pagamento.turnoId
        && existentePagamento.forma === pagamento.forma
        && existentePagamento.valorCentavos === pagamento.valorCentavos),
    `Colisão de identidade no pagamento ${pagamento.id}.`);
    await cliente.orm.public.Pagamento.where({ id: pagamento.id }).upsert({
      create: {
        id: pagamento.id,
        comandaId: pagamento.comandaId,
        turnoId: pagamento.turnoId,
        forma: pagamento.forma,
        valorCentavos: pagamento.valorCentavos,
        confirmadoManualmente: pagamento.confirmadoManualmente,
        criadoEm: pagamento.criadoEm,
      },
      update: {
        forma: pagamento.forma,
        valorCentavos: pagamento.valorCentavos,
        confirmadoManualmente: pagamento.confirmadoManualmente,
      },
    });

    for (const evento of pagamento.eventosCedula) {
      const existenteEvento = await cliente.orm.public.EventoCedula.where({ id: evento.id }).first();
      exigirCompatibilidade(!existenteEvento
        || (existenteEvento.pagamentoId === evento.pagamentoId
          && existenteEvento.tipo === evento.tipo
          && existenteEvento.valorCentavos === evento.valorCentavos),
      `Colisão de identidade no evento de cédula ${evento.id}.`);
      await cliente.orm.public.EventoCedula.where({ id: evento.id }).upsert({
        create: {
          id: evento.id,
          pagamentoId: evento.pagamentoId,
          tipo: evento.tipo,
          valorCentavos: evento.valorCentavos,
          criadoEm: evento.criadoEm,
        },
        update: { tipo: evento.tipo, valorCentavos: evento.valorCentavos },
      });
    }
  }
}

async function sincronizarConsumoEquipe(
  cliente: ClienteNuvemOuTransacao,
  consumo: DadosConsumoEquipe,
  sincronizadoEm: Date,
) {
  await cliente.orm.public.ConsumoEquipe.where({ id: consumo.id }).upsert({
    create: {
      id: consumo.id,
      pessoaNome: consumo.pessoaNome,
      produtoId: consumo.produtoId,
      descricaoItem: consumo.descricaoItem,
      quantidade: consumo.quantidade,
      precoUnitarioCentavos: consumo.precoUnitarioCentavos,
      descontoPercentual: consumo.descontoPercentual,
      descontoCentavos: consumo.descontoCentavos,
      valorTotalCentavos: consumo.valorTotalCentavos,
      observacao: consumo.observacao,
      status: consumo.status,
      formaAcerto: consumo.formaAcerto,
      criadoEm: consumo.criadoEm,
      pagoEm: consumo.pagoEm,
      sincronizado: true,
      sincronizadoEm,
    },
    update: {
      status: consumo.status,
      formaAcerto: consumo.formaAcerto,
      pagoEm: consumo.pagoEm,
      sincronizado: true,
      sincronizadoEm,
    },
  });
}

export class RepositorioSincronizacaoNuvem implements RepositorioSincronizacaoNuvemPort {
  constructor(
    private readonly identificar: typeof exigirSessao = () => exigirSessao(),
    private readonly transacionar: typeof transacaoOperacional = transacaoOperacional,
  ) {}

  async sincronizar(): Promise<ResultadoSincronizacaoNuvem> {
    await this.identificar();
    const cliente = obterClienteNuvem();
    if (!cliente) throw new ErroRegra("A sincronização com a nuvem não está configurada neste ambiente.");

    const [comandas, movimentacoes, consumos] = await Promise.all([
      db.orm.public.Comanda
        .where({ status: "FECHADA", sincronizado: false })
        .orderBy((comanda) => comanda.id.asc())
        .limit(LIMITE_LOTE)
        .include("itens")
        .include("pagamentos", (pagamento) => pagamento.include("eventosCedula"))
        .all(),
      db.orm.public.MovimentacaoEstoque
        .where({ sincronizado: false })
        .orderBy((movimentacao) => movimentacao.criadoEm.asc())
        .limit(LIMITE_LOTE)
        .all(),
      db.orm.public.ConsumoEquipe
        .where({ sincronizado: false })
        .orderBy((consumo) => consumo.criadoEm.asc())
        .limit(LIMITE_LOTE)
        .all(),
    ]);

    const sincronizadoEm = new Date();
    if (comandas.length || movimentacoes.length || consumos.length) {
      const dependencias = await buscarDependencias(comandas, movimentacoes, consumos);
      await cliente.transaction(async (transacao) => {
        for (const categoria of dependencias.categorias) await sincronizarCategoria(transacao, categoria);
        for (const usuario of dependencias.usuarios) await sincronizarUsuario(transacao, usuario);
        for (const mesa of dependencias.mesas) await sincronizarMesa(transacao, mesa);
        for (const turno of dependencias.turnos) await sincronizarTurno(transacao, turno);
        for (const produto of dependencias.produtos) await sincronizarProduto(transacao, produto);

        for (const comanda of comandas) await sincronizarComanda(transacao, comanda);
        for (const movimentacao of movimentacoes) {
          const existente = await transacao.orm.public.MovimentacaoEstoque
            .where({ id: movimentacao.id }).first();
          if (existente) {
            exigirCompatibilidade(mesmaMovimentacao(existente, movimentacao),
              `Colisão de identidade na movimentação de estoque ${movimentacao.id}.`);
            continue;
          }
          await aplicarMovimentacao(transacao, movimentacao, true);
        }
        for (const consumo of consumos) {
          await sincronizarConsumoEquipe(transacao, consumo, sincronizadoEm);
        }

        const sequencias: (Parameters<typeof atualizarSequencia>[1])[] = [];
        if (dependencias.categorias.length) sequencias.push("CategoriaProduto");
        if (dependencias.mesas.length) sequencias.push("Mesa");
        if (dependencias.usuarios.length) sequencias.push("Usuario");
        if (dependencias.turnos.length) sequencias.push("TurnoCaixa");
        if (dependencias.produtos.length) sequencias.push("Produto");
        if (comandas.length) sequencias.push("Comanda");
        if (comandas.some((comanda) => comanda.itens.length)) sequencias.push("ItemComanda");
        if (comandas.some((comanda) => comanda.pagamentos.length)) sequencias.push("Pagamento");
        if (comandas.some((comanda) => comanda.pagamentos.some((pagamento) => pagamento.eventosCedula.length))) {
          sequencias.push("EventoCedula");
        }
        for (const tabela of sequencias) await atualizarSequencia(transacao, tabela);
      });

      const idsComandas = comandas.map((comanda) => comanda.id);
      const idsMovimentacoes = movimentacoes.map((movimentacao) => movimentacao.id);
      const idsConsumos = consumos.map((consumo) => consumo.id);
      await this.transacionar(async (transacao) => {
        if (idsComandas.length) {
          await transacao.orm.public.Comanda
            .where((comanda) => comanda.id.in(idsComandas))
            .updateAll({ sincronizado: true, sincronizadoEm });
        }
        if (idsMovimentacoes.length) {
          await transacao.orm.public.MovimentacaoEstoque
            .where((movimentacao) => movimentacao.id.in(idsMovimentacoes))
            .updateAll({ sincronizado: true, sincronizadoEm });
        }
        if (idsConsumos.length) {
          await transacao.orm.public.ConsumoEquipe
            .where((consumo) => consumo.id.in(idsConsumos))
            .updateAll({ sincronizado: true, sincronizadoEm });
        }
      });
    }

    const movimentacoesNuvem = await cliente.orm.public.MovimentacaoEstoque
      .where({ sincronizado: false })
      .orderBy((movimentacao) => movimentacao.criadoEm.asc())
      .limit(LIMITE_LOTE)
      .all();
    const idsProdutoNuvem = new Set(movimentacoesNuvem.map((movimentacao) => movimentacao.produtoId));
    const [produtosNuvem, produtosLocais] = idsProdutoNuvem.size
      ? await Promise.all([
        cliente.orm.public.Produto.where((produto) => produto.id.in([...idsProdutoNuvem])).all(),
        db.orm.public.Produto.where((produto) => produto.id.in([...idsProdutoNuvem])).all(),
      ])
      : [[], []];
    for (const produtoNuvem of produtosNuvem) {
      const produtoLocal = produtosLocais.find((produto) => produto.id === produtoNuvem.id);
      exigirCompatibilidade(
        !!produtoLocal,
        `O produto ${produtoNuvem.id} da nuvem não foi encontrado no banco local.`,
      );
    }
    exigirCompatibilidade(produtosNuvem.length === idsProdutoNuvem.size,
      "Há produto ausente na nuvem para uma movimentação pendente.");

    if (movimentacoesNuvem.length) {
      await this.transacionar(async (transacao) => {
        for (const movimentacao of movimentacoesNuvem) {
          const existente = await transacao.orm.public.MovimentacaoEstoque
            .where({ id: movimentacao.id }).first();
          if (existente) {
            exigirCompatibilidade(mesmaMovimentacao(existente, movimentacao),
              `Colisão de identidade na movimentação de estoque ${movimentacao.id}.`);
            continue;
          }
          await aplicarMovimentacao(transacao, movimentacao, true);
        }
      });
      const idsMovimentacoesNuvem = movimentacoesNuvem.map((movimentacao) => movimentacao.id);
      await cliente.transaction(async (transacao) => {
        await transacao.orm.public.MovimentacaoEstoque
          .where((movimentacao) => movimentacao.id.in(idsMovimentacoesNuvem))
          .updateAll({ sincronizado: true, sincronizadoEm });
      });
    }

    const status = await this.consultarStatusSemIdentificar(cliente);
    return {
      sincronizadas: comandas.length + movimentacoes.length + consumos.length + movimentacoesNuvem.length,
      pendentes: status.pendentes,
      ultimaSincronizacao: sincronizadoEm,
    };
  }

  async consultarStatus(): Promise<StatusSincronizacaoNuvem> {
    await this.identificar();
    const cliente = obterClienteNuvem();
    if (!cliente) return { nuvemAtiva: false, pendentes: await this.contarPendentesLocais() };
    return this.consultarStatusSemIdentificar(cliente);
  }

  async contarPendentesLocais(): Promise<number> {
    await this.identificar();
    const [comandas, movimentacoes, consumos] = await Promise.all([
      db.orm.public.Comanda.where({ status: "FECHADA", sincronizado: false }).all(),
      db.orm.public.MovimentacaoEstoque.where({ sincronizado: false }).all(),
      db.orm.public.ConsumoEquipe.where({ sincronizado: false }).all(),
    ]);
    return comandas.length + movimentacoes.length + consumos.length;
  }

  private async consultarStatusSemIdentificar(cliente: ClienteNuvem): Promise<StatusSincronizacaoNuvem> {
    const [comandas, movimentacoesLocais, consumosLocais, movimentacoesNuvem] = await Promise.all([
      db.orm.public.Comanda.where({ status: "FECHADA", sincronizado: false }).all(),
      db.orm.public.MovimentacaoEstoque.where({ sincronizado: false }).all(),
      db.orm.public.ConsumoEquipe.where({ sincronizado: false }).all(),
      cliente.orm.public.MovimentacaoEstoque.where({ sincronizado: false }).all(),
    ]);
    return {
      nuvemAtiva: true,
      pendentes: comandas.length + movimentacoesLocais.length + consumosLocais.length + movimentacoesNuvem.length,
    };
  }
}