import { NextResponse } from "next/server";
import { ErroRegra } from "@/domain/services/ErroRegra";

export function ehObjetoJson(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

export async function lerObjetoJson(requisicao: Request): Promise<Record<string, unknown> | null> {
  const valor: unknown = await requisicao.json().catch(() => null);
  return ehObjetoJson(valor) ? valor : null;
}

export function respostaErroEstoque(erro: unknown, contexto: string) {
  if (erro instanceof ErroRegra) {
    const naoAutorizado = erro.message.startsWith("Acesso não autorizado.");
    return NextResponse.json({ erro: erro.message }, { status: naoAutorizado ? 401 : 400 });
  }
  console.error(contexto, erro);
  return NextResponse.json({ erro: "Não foi possível concluir a operação de estoque." }, { status: 500 });
}

export function dataLocalHoje(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function obterPeriodoData(data: string): { inicio: Date; fim: Date } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const calendario = new Date(`${data}T00:00:00.000Z`);
  if (!Number.isFinite(calendario.getTime()) || calendario.toISOString().slice(0, 10) !== data) return null;
  return {
    inicio: new Date(`${data}T00:00:00.000-03:00`),
    fim: new Date(`${data}T23:59:59.999-03:00`),
  };
}
