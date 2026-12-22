import { NextResponse } from "next/server";
import {
  RegistrarEntradaEstoqueUseCase,
  type ItemEntradaEstoque,
} from "@/application/use-cases/RegistrarEntradaEstoqueUseCase";
import { RepositorioEstoque } from "@/infrastructure/database/RepositorioEstoque";
import { ehObjetoJson, lerObjetoJson, respostaErroEstoque } from "../_utils";

export async function POST(requisicao: Request) {
  const corpo = await lerObjetoJson(requisicao);
  if (!corpo || !Array.isArray(corpo.itens) || corpo.itens.length === 0) {
    return NextResponse.json({ erro: "Informe os produtos e quantidades da entrada." }, { status: 400 });
  }
  if (corpo.observacao !== undefined && typeof corpo.observacao !== "string") {
    return NextResponse.json({ erro: "A observação da entrada deve ser um texto." }, { status: 400 });
  }
  const itens: ItemEntradaEstoque[] = [];
  for (const item of corpo.itens) {
    if (!ehObjetoJson(item) || typeof item.produtoId !== "number" || typeof item.quantidade !== "number") {
      return NextResponse.json({ erro: "Há um produto ou quantidade inválida na entrada." }, { status: 400 });
    }
    itens.push({ produtoId: item.produtoId, quantidade: item.quantidade });
  }
  try {
    const casoDeUso = new RegistrarEntradaEstoqueUseCase(new RepositorioEstoque());
    await casoDeUso.executar({
      itens,
      ...(typeof corpo.observacao === "string" ? { observacao: corpo.observacao } : {}),
    });
    return NextResponse.json({ sucesso: true });
  } catch (erro) {
    return respostaErroEstoque(erro, "Falha ao registrar entrada de estoque.");
  }
}
