import { NextResponse } from "next/server";
import { SincronizarNuvemUseCase } from "@/application/use-cases/SincronizarNuvemUseCase";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { RepositorioSincronizacaoNuvem } from "@/infrastructure/database/RepositorioSincronizacaoNuvem";

export async function GET() {
  const repositorio = new RepositorioSincronizacaoNuvem();
  try {
    const casoDeUso = new SincronizarNuvemUseCase(repositorio);
    return NextResponse.json(await casoDeUso.consultarStatus());
  } catch (erro) {
    if (erro instanceof ErroRegra) {
      const naoAutorizado = erro.message.startsWith("Acesso não autorizado.");
      return NextResponse.json({ erro: erro.message }, { status: naoAutorizado ? 401 : 400 });
    }
    if (process.env.DATABASE_URL_NUVEM?.trim()) {
      try {
        const pendentes = await repositorio.contarPendentesLocais();
        return NextResponse.json({ nuvemAtiva: true, pendentes }, { status: 503 });
      } catch (erroLocal) {
        if (erroLocal instanceof ErroRegra) {
          const naoAutorizado = erroLocal.message.startsWith("Acesso não autorizado.");
          return NextResponse.json({ erro: erroLocal.message }, { status: naoAutorizado ? 401 : 400 });
        }
        console.error("Falha ao consultar pendências locais de sincronização.", erroLocal);
      }
    }
    console.error("Falha ao consultar o status da sincronização.", erro);
    return NextResponse.json({ erro: "Não foi possível consultar a sincronização." }, { status: 500 });
  }
}
