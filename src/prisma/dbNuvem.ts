import "server-only";
import postgres from "@prisma/orm-postgres/runtime";
import { contract } from "./db";

function criarCliente(url: string) {
  return postgres({ contract, url });
}

let clienteNuvem: ReturnType<typeof criarCliente> | null = null;

export function obterClienteNuvem() {
  const url = process.env.DATABASE_URL_NUVEM?.trim();
  if (!url) return null;
  clienteNuvem ??= criarCliente(url);
  return clienteNuvem;
}
