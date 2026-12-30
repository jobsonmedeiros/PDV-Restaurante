export function criarChaveTentativaLogin(usuarioId?: number): string {
  if (usuarioId === undefined) return "login:anonimo";
  if (!Number.isSafeInteger(usuarioId) || usuarioId < 1) {
    throw new Error("Identificador do operador inválido para limitar tentativas.");
  }
  return `login:${usuarioId}`;
}

export function criarChaveTentativaGerente(solicitanteId: number): string {
  if (!Number.isSafeInteger(solicitanteId) || solicitanteId < 1) {
    throw new Error("Identificador do solicitante inválido para limitar tentativas.");
  }
  return `autorizacao-gerente:${solicitanteId}`;
}

export function criarChaveTentativaIp(
  origem: "login" | "autorizacao-gerente",
  ipBruto?: string | null
): string {
  const primeiroIp = (ipBruto ?? "").split(",")[0]?.trim() ?? "";
  const ipSeguro = primeiroIp.replace(/[^a-zA-Z0-9.:-]/g, "").slice(0, 64);
  return `ip:${origem}:${ipSeguro || "local"}`;
}