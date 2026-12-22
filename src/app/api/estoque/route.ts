import { NextResponse } from "next/server";
import { ConsultarResumoEstoqueEVendasUseCase } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { RepositorioEstoque } from "@/infrastructure/database/RepositorioEstoque";
import { dataLocalHoje, obterPeriodoData, respostaErroEstoque } from "./_utils";

export async function GET(requisicao: Request) {
  try {
    const data = new URL(requisicao.url).searchParams.get("data") ?? dataLocalHoje();
    const periodo = obterPeriodoData(data);
    if (!periodo) {
      return NextResponse.json({ erro: "Informe uma data válida no formato AAAA-MM-DD." }, { status: 400 });
    }
    const casoDeUso = new ConsultarResumoEstoqueEVendasUseCase(new RepositorioEstoque());
    return NextResponse.json(await casoDeUso.executar(periodo), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (erro) {
    return respostaErroEstoque(erro, "Falha ao consultar o resumo de estoque.");
  }
}
