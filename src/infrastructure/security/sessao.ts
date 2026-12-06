import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { db } from "@/prisma/db";

export type PerfilUsuario = "GERENTE" | "CAIXA" | "GARCOM" | "COZINHA" | "BUFE";
export interface SessaoOperador { id: number; nome: string; perfil: PerfilUsuario }
const NOME_COOKIE = "pdv_restaurante_sessao";
export const resumir = (valor: string) => createHash("sha256").update(valor).digest("hex");

export async function criarSessao(usuario: SessaoOperador & { pinHash: string }) {
  await revogarSessao();
  await db.orm.public.SessaoAcesso.where(sessao => sessao.expiraEm.lt(new Date())).deleteAll();
  const token = randomBytes(32).toString("hex");
  const expiraEm = new Date(Date.now() + 12 * 60 * 60 * 1000);
  await db.orm.public.SessaoAcesso.create({ tokenHash: resumir(token), usuarioId: usuario.id,
    credencialHash: resumir(usuario.pinHash), expiraEm });
  (await cookies()).set(NOME_COOKIE, token, { httpOnly: true, sameSite: "strict", path: "/",
    secure: process.env.COOKIE_HTTPS === "true", expires: expiraEm });
}

export async function obterSessao(): Promise<SessaoOperador | null> {
  const token = (await cookies()).get(NOME_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const sessao = await db.orm.public.SessaoAcesso.where({ tokenHash: resumir(token) }).first();
  if (!sessao || sessao.expiraEm <= new Date()) return null;
  const usuario = await db.orm.public.Usuario.where({ id: sessao.usuarioId, ativo: true }).first();
  if (!usuario || sessao.credencialHash !== resumir(usuario.pinHash)) return null;
  return { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil };
}

export async function exigirSessao(perfis?: readonly PerfilUsuario[]): Promise<SessaoOperador> {
  const sessao = await obterSessao();
  if (!sessao || (perfis && !perfis.includes(sessao.perfil))) throw new ErroRegra("Acesso não autorizado. Faça login com um operador permitido.");
  return sessao;
}

export async function revogarSessao() {
  const armazenamento = await cookies();
  const token = armazenamento.get(NOME_COOKIE)?.value;
  if (token && /^[a-f0-9]{64}$/.test(token)) await db.orm.public.SessaoAcesso.where({ tokenHash: resumir(token) }).delete();
  armazenamento.delete(NOME_COOKIE);
}
