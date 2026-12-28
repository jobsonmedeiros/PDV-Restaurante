import { NextResponse } from "next/server";
import { SincronizarNuvemUseCase } from "@/application/use-cases/SincronizarNuvemUseCase";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { RepositorioSincronizacaoNuvem } from "@/infrastructure/database/RepositorioSincronizacaoNuvem";

export async function POST() {
  try {
    const casoDeUso = new SincronizarNuvemUseCase(new RepositorioSincronizacaoNuvem());
    return NextResponse.json(await casoDeUso.executar());
  } catch (erro) {
    if (erro instanceof ErroRegra) {
      const naoAutorizado = erro.message.startsWith("Acesso não autorizado.");
      return NextResponse.json({ erro: erro.message }, { status: naoAutorizado ? 401 : 400 });
    }
    console.error("Falha na sincronização com a nuvem.", erro);
    const detalhe = erro instanceof Error ? erro.message : String(erro);
    return NextResponse.json(
      { erro: "Não foi possível concluir a sincronização.", detalhe },
      { status: 500 },
    );
  }
}