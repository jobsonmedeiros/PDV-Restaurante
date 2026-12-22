function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

export async function mensagemErroRespostaApi(resposta: Response, padrao: string): Promise<string> {
  const corpo: unknown = await resposta.json().catch(() => null);
  return ehObjeto(corpo) && typeof corpo.erro === "string" ? corpo.erro : padrao;
}
