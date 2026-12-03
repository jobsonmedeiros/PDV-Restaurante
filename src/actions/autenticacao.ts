"use server";

import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { db } from "@/prisma/db";

export type PerfilUsuario = "GERENTE" | "CAIXA" | "GARCOM" | "COZINHA" | "BUFE";

export interface SessaoOperador {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

const NOME_COOKIE_SESSAO = "pdv_restaurante_sessao";

export async function autenticarOperadorAction(
  pinDigitado: string,
  apenasCaixaOuGerente = false
): Promise<{ sucesso: boolean; operador?: SessaoOperador; erro?: string }> {
  const pinLimpo = pinDigitado.trim();
  if (!pinLimpo) {
    return { sucesso: false, erro: "Informe seu PIN pessoal." };
  }

  const usuariosAtivos = await db.orm.public.Usuario.where({ ativo: true }).all();

  for (const usuario of usuariosAtivos) {
    const pinConfere = await bcrypt.compare(pinLimpo, usuario.pinHash);
    if (pinConfere) {
      if (
        apenasCaixaOuGerente &&
        usuario.perfil !== "CAIXA" &&
        usuario.perfil !== "GERENTE"
      ) {
        return {
          sucesso: false,
          erro: `Acesso negado: apenas CAIXA ou GERENTE podem operar o caixa (Perfil: ${usuario.perfil}).`,
        };
      }

      const sessao: SessaoOperador = {
        id: usuario.id,
        nome: usuario.nome,
        perfil: usuario.perfil as PerfilUsuario,
      };

      const cookieStore = await cookies();
      cookieStore.set(NOME_COOKIE_SESSAO, JSON.stringify(sessao), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      });

      return { sucesso: true, operador: sessao };
    }
  }

  return { sucesso: false, erro: "PIN inválido ou operador inativo." };
}
export async function obterSessaoAtualAction(): Promise<SessaoOperador | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(NOME_COOKIE_SESSAO)?.value;
  if (!raw) return null;

  try {
    return JSON.parse(raw) as SessaoOperador;
  } catch {
    return null;
  }
}

export async function encerrarSessaoAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(NOME_COOKIE_SESSAO);
}

export async function validarPinGerenteAction(
  pinDigitado: string
): Promise<{ valido: boolean; gerente?: SessaoOperador }> {
  const pinLimpo = pinDigitado.trim();
  if (!pinLimpo) return { valido: false };

  const gerentesAtivos = await db.orm.public.Usuario
    .where({ ativo: true, perfil: "GERENTE" })
    .all();

  for (const gerente of gerentesAtivos) {
    const confere = await bcrypt.compare(pinLimpo, gerente.pinHash);
    if (confere) {
      return {
        valido: true,
        gerente: {
          id: gerente.id,
          nome: gerente.nome,
          perfil: "GERENTE",
        },
      };
    }
  }

  return { valido: false };
}

export async function listarOperadoresAtivosAction(): Promise<
  Array<{ id: number; nome: string; perfil: PerfilUsuario }>
> {
  const usuarios = await db.orm.public.Usuario.where({ ativo: true }).all();
  return usuarios.map((u) => ({
    id: u.id,
    nome: u.nome,
    perfil: u.perfil as PerfilUsuario,
  }));
}
