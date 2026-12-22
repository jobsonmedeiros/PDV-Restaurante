import { NextResponse } from "next/server";
import { AtualizarConfiguracaoEstoqueProdutoUseCase } from "@/application/use-cases/AtualizarConfiguracaoEstoqueProdutoUseCase";
import { RepositorioEstoque } from "@/infrastructure/database/RepositorioEstoque";
import { lerObjetoJson, respostaErroEstoque } from "../_utils";

export async function PATCH(requisicao: Request) {
  const corpo = await lerObjetoJson(requisicao);
  if (!corpo
    || typeof corpo.produtoId !== "number"
    || typeof corpo.controlarEstoque !== "boolean"
    || typeof corpo.estoqueMinimo !== "number"
    || (corpo.descricaoEmbalagem !== null && typeof corpo.descricaoEmbalagem !== "string")
    || (corpo.imagemUrl !== null && typeof corpo.imagemUrl !== "string")) {
    return NextResponse.json({ erro: "Informe todos os campos válidos da configuração do produto." }, { status: 400 });
  }
  try {
    const casoDeUso = new AtualizarConfiguracaoEstoqueProdutoUseCase(new RepositorioEstoque());
    await casoDeUso.executar({
      produtoId: corpo.produtoId,
      controlarEstoque: corpo.controlarEstoque,
      estoqueMinimo: corpo.estoqueMinimo,
      descricaoEmbalagem: corpo.descricaoEmbalagem,
      imagemUrl: corpo.imagemUrl,
    });
    return NextResponse.json({ sucesso: true });
  } catch (erro) {
    return respostaErroEstoque(erro, "Falha ao atualizar configuração de estoque do produto.");
  }
}
