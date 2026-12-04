import { ErroRegra } from "./ErroRegra";
export function validarInteiro(valor: unknown, nome: string, minimo = 1, maximo = 2147483647): asserts valor is number {
  if (typeof valor !== "number" || !Number.isSafeInteger(valor) || valor < minimo || valor > maximo) {
    throw new ErroRegra(`${nome} deve ser um inteiro entre ${minimo} e ${maximo}.`);
  }
}

export function validarTexto(valor: unknown, nome: string, limite = 200): string {
  if (typeof valor !== "string" || !valor.trim() || valor.trim().length > limite) {
    throw new ErroRegra(`Informe ${nome} com até ${limite} caracteres.`);
  }
  return valor.trim();
}
