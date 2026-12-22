import { NextResponse } from "next/server";
import { AjustarEstoqueUseCase } from "@/application/use-cases/AjustarEstoqueUseCase";
import { RepositorioEstoque } from "@/infrastructure/database/RepositorioEstoque";
import { lerObjetoJson, respostaErroEstoque } from "../_utils";

export async function POST(requisicao: Request) {
  const corpo = await lerObjetoJson(requisicao);
  if (!corpo
    || typeof corpo.produtoId !== "number"
    || typeof corpo.quantidade !== "number"
    || typeof corpo.observacao !== "string") {
    return NextResponse.json({ erro: "Informe produto, quantidade e observação para o ajuste." }, { status: 400 });
  }
  try {
    const casoDeUso = new AjustarEstoqueUseCase(new RepositorioEstoque());
    await casoDeUso.executar({
      produtoId: corpo.produtoId,
      quantidade: corpo.quantidade,
      observacao: corpo.observacao,
    });
    return NextResponse.json({ sucesso: true });
  } catch (erro) {
    return respostaErroEstoque(erro, "Falha ao ajustar estoque.");
  }
}
