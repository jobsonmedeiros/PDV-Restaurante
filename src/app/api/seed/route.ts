import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({ sucesso: false, erro: "Inicialização disponível somente pelo comando local de configuração." }, { status: 410 });
}
