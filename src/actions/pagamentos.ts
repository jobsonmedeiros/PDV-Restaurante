"use server";
import { db } from "@/prisma/db";
import { validarPinGerenteAction } from "./autenticacao";
import { listarComandasAbertasPainelAction } from "./comandas";
import { criarCategoriaCatalogoAction, salvarNovoProdutoAction } from "./produtos";
import { RegistrarVendaUseCase, type DadosVenda } from "@/application/use-cases/RegistrarVendaUseCase";
import { RepositorioVendas } from "@/infrastructure/database/RepositorioVendas";
import { exigirSessao } from "@/infrastructure/security/sessao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { registrarEventoComanda } from "@/infrastructure/database/comandas";
import { validarInteiro } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";

export async function obterDadosPdvAction() {
  await exigirSessao();
  const config = await db.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
  if (!config) throw new ErroRegra("Configure o restaurante antes de operar.");
  const categorias = await db.orm.public.CategoriaProduto.where({ ativa: true }).orderBy(c => c.ordem.asc()).all();
  const produtos = await db.orm.public.Produto.where({ ativo: true, disponivel: true })
    .where(p => p.categoriaId.in(categorias.map(c => c.id))).all();
  return { modoOperacao: config.modoOperacao, totalMesas: config.totalMesas,
    categorias: categorias.map(c => ({ id: c.id, nome: c.nome })),
    produtos: produtos.map(p => ({ id: p.id, nome: p.nome, categoriaId: p.categoriaId, precoCentavos: p.precoCentavos, imagemUrl: p.imagemUrl })),
    comandasAbertas: await listarComandasAbertasPainelAction() };
}

export async function alterarModoOperacaoAction(novoModo: "COMANDA_PAPEL" | "PEDIDOS_SALAO", pinGerente: string) {
  return executarAcao(async () => {
    await exigirSessao(["CAIXA", "GERENTE"]);
    if (!["COMANDA_PAPEL", "PEDIDOS_SALAO"].includes(novoModo)) throw new ErroRegra("Modo inválido.");
    const autorizacao = await validarPinGerenteAction(pinGerente);
    if (!autorizacao.valido || !autorizacao.gerente) throw new ErroRegra("PIN do gerente inválido ou limite de tentativas atingido.");
    return transacaoOperacional(async transacao => {
      const aberta = await transacao.orm.public.Comanda.where({ status: "ABERTA" }).first();
      if (aberta) throw new ErroRegra("Encerre as comandas abertas antes de alterar o modo.");
      await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({ modoOperacao: novoModo });
      await registrarEventoComanda(transacao, autorizacao.gerente!.id, "ALTERACAO_MODO_OPERACAO", { novoModo });
      return { sucesso: true as const };
    });
  });
}

export async function salvarTotalMesasAction(novoTotal: number, pinGerente: string) {
  return executarAcao(async () => {
    await exigirSessao(["CAIXA", "GERENTE"]); validarInteiro(novoTotal, "Total de mesas", 1, 500);
    const autorizacao = await validarPinGerenteAction(pinGerente);
    if (!autorizacao.valido || !autorizacao.gerente) throw new ErroRegra("PIN do gerente inválido ou limite de tentativas atingido.");
    return transacaoOperacional(async transacao => {
      const mesas = await transacao.orm.public.Mesa.all();
      const removidas = mesas.filter(m => m.numero > novoTotal).map(m => m.id);
      if (removidas.length && await transacao.orm.public.Comanda.where({ status: "ABERTA" }).where(c => c.mesaId.in(removidas)).first()) {
        throw new ErroRegra("Há comandas abertas nas mesas que seriam desativadas.");
      }
      for (let numero = 1; numero <= novoTotal; numero++) {
        const existente = mesas.find(m => m.numero === numero);
        if (!existente) await transacao.orm.public.Mesa.create({ numero, ativa: true });
        else if (!existente.ativa) await transacao.orm.public.Mesa.where({ id: existente.id }).update({ ativa: true });
      }
      if (removidas.length) await transacao.orm.public.Mesa.where(m => m.id.in(removidas)).updateAll({ ativa: false });
      await transacao.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).update({ totalMesas: novoTotal });
      await registrarEventoComanda(transacao, autorizacao.gerente!.id, "EDICAO_TOTAL_MESAS", { novoTotal });
      return { sucesso: true as const };
    });
  });
}
export async function criarCategoriaAction(nome: string) { return criarCategoriaCatalogoAction(nome); }
export async function criarProdutoAction(dados: { nome: string; categoriaId: number; precoCentavos: number }) { return salvarNovoProdutoAction(dados); }
export async function finalizarVendaPdvAction(dados: DadosVenda) {
  return executarAcao(() => new RegistrarVendaUseCase(new RepositorioVendas()).executar(dados));
}
