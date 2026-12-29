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
