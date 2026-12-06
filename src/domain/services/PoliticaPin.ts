/** Mantém os PINs de operação escolhidos pelo responsável pelo restaurante. */
export function pinSeguro(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4,8}$/.test(pin);
}
