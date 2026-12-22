function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

export async function sincronizarNuvemSilenciosamente(): Promise<void> {
  try {
    const consulta = await fetch("/api/sincronizacao/status", { cache: "no-store" });
    const dados: unknown = await consulta.json();
    if (!ehObjeto(dados) || typeof dados.nuvemAtiva !== "boolean") {
      throw new Error("Resposta inválida ao consultar a sincronização.");
    }
    if (!dados.nuvemAtiva) return;

    const resposta = await fetch("/api/sincronizacao", { method: "POST" });
    if (!resposta.ok) throw new Error(`A sincronização respondeu com HTTP ${resposta.status}.`);
    window.dispatchEvent(new Event("pdv:sincronizacao-atualizada"));
  } catch (erro) {
    console.error("A sincronização automática não foi concluída.", erro);
    window.dispatchEvent(new Event("pdv:sincronizacao-atualizada"));
  }
}
