import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro } from "@/domain/services/Validacao";
import type { TipoMovimentacaoEstoque } from "@/domain/entities/MovimentacaoEstoque";
import type { Transacao } from "./transacao";

interface DadosMovimentacao {
  produtoId: number;
  tipo: TipoMovimentacaoEstoque;
  quantidade: number;
  variacaoEstoque: number;
  observacao?: string;
  somenteProdutosControlados?: boolean;
}

export async function registrarMovimentacaoEstoque(
  transacao: Transacao,
  dados: DadosMovimentacao,
): Promise<void> {
  validarInteiro(dados.produtoId, "Produto");
  validarInteiro(dados.quantidade, "Quantidade");
  if (!Number.isSafeInteger(dados.variacaoEstoque)
    || dados.variacaoEstoque === 0
    || Math.abs(dados.variacaoEstoque) !== dados.quantidade) {
    throw new ErroRegra("A variação de estoque deve corresponder à quantidade movimentada.");
  }

  const produto = await transacao.orm.public.Produto.where({ id: dados.produtoId }).first();
  if (!produto) throw new ErroRegra("Produto não encontrado para movimentação de estoque.");
  if (dados.somenteProdutosControlados && !produto.controlarEstoque) return;

  const novoEstoque = produto.estoqueAtual + dados.variacaoEstoque;
  if (!Number.isSafeInteger(novoEstoque) || novoEstoque < -2147483648 || novoEstoque > 2147483647) {
    throw new ErroRegra("A movimentação ultrapassa o limite permitido para o saldo de estoque.");
  }

  await transacao.orm.public.Produto.where({ id: produto.id }).update({ estoqueAtual: novoEstoque });
  await transacao.orm.public.MovimentacaoEstoque.create({
    produtoId: produto.id,
    tipo: dados.tipo,
    quantidade: dados.quantidade,
    variacaoEstoque: dados.variacaoEstoque,
    observacao: dados.observacao ?? null,
    sincronizado: false,
  });
}
