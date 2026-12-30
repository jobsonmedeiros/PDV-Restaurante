"use server";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { db } from "@/prisma/db";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { criarSessao, exigirSessao, obterSessao, revogarSessao, type SessaoOperador } from "@/infrastructure/security/sessao";
import {
  criarChaveTentativaGerente,
  criarChaveTentativaIp,
  criarChaveTentativaLogin,
} from "@/infrastructure/security/IdentificadorTentativaAcesso";
export type { PerfilUsuario, SessaoOperador } from "@/infrastructure/security/sessao";

const JANELA_MS = 60000;

async function obterIpCliente(): Promise<string> {
  try {
    const cabecalhos = await headers();
    return cabecalhos.get("x-forwarded-for") ?? cabecalhos.get("x-real-ip") ?? "local";
  } catch {
    return "local";
  }
}

async function consumirTentativa(
  transacao: Parameters<Parameters<typeof transacaoOperacional>[0]>[0],
  chave: string,
  limite: number,
  agora: Date
): Promise<boolean> {
  const tentativa = await transacao.orm.public.TentativaAcesso.where({ chave }).first();
  const naJanela = Boolean(tentativa && agora.getTime() - tentativa.inicioJanela.getTime() < JANELA_MS);
  if (naJanela && tentativa!.quantidade >= limite) return false;
  const valores = {
    quantidade: naJanela ? tentativa!.quantidade + 1 : 1,
    inicioJanela: naJanela ? tentativa!.inicioJanela : agora,
  };
  if (tentativa) await transacao.orm.public.TentativaAcesso.where({ chave }).update(valores);
  else await transacao.orm.public.TentativaAcesso.create({ chave, ...valores });
  return true;
}

async function conferirPin(pin: string, somenteGerente: boolean, usuarioId?: number, solicitanteId?: number) {
  if (typeof pin !== "string" || !/^\d{4,8}$/.test(pin)) return null;
  if (usuarioId !== undefined && (!Number.isSafeInteger(usuarioId) || usuarioId < 1)) return null;
  const ipCliente = await obterIpCliente();
  return transacaoOperacional(async (transacao) => {
    let consulta = transacao.orm.public.Usuario.where({ ativo: true });
    if (somenteGerente) consulta = consulta.where({ perfil: "GERENTE" });
    if (usuarioId !== undefined) consulta = consulta.where({ id: usuarioId });
    const usuarios = await consulta.all();
    if (!usuarios.length) return null;

    let chave: string;
    let chaveIp: string;
    if (somenteGerente) {
      if (solicitanteId === undefined) throw new Error("A sessão solicitante é necessária para limitar tentativas de gerente.");
      chave = criarChaveTentativaGerente(solicitanteId);
      chaveIp = criarChaveTentativaIp("autorizacao-gerente", ipCliente);
    } else {
      chave = criarChaveTentativaLogin(usuarioId);
      chaveIp = criarChaveTentativaIp("login", ipCliente);
    }

    const agora = new Date();
    const permitidoOperador = await consumirTentativa(transacao, chave, somenteGerente ? 10 : 30, agora);
    if (!permitidoOperador) return null;
    const permitidoIp = await consumirTentativa(transacao, chaveIp, somenteGerente ? 15 : 40, agora);
    if (!permitidoIp) return null;

    for (const usuario of usuarios) if (await bcrypt.compare(pin, usuario.pinHash)) return usuario;
    return null;
  });
}

export async function autenticarOperadorAction(pin: string, apenasCaixaOuGerente = false, usuarioId?: number): Promise<{ sucesso: boolean; operador?: SessaoOperador; erro?: string }> {
  const usuario = await conferirPin(pin, false, usuarioId);
  if (!usuario || (apenasCaixaOuGerente && usuario.perfil !== "CAIXA" && usuario.perfil !== "GERENTE")) {
    return { sucesso: false, erro: "PIN inválido, acesso não permitido ou limite de tentativas atingido. Aguarde um minuto." };
  }
  await criarSessao(usuario);
  return { sucesso: true, operador: { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } };
}
export async function obterSessaoAtualAction() { return obterSessao(); }
export async function encerrarSessaoAction() { await revogarSessao(); }
export async function validarPinGerenteAction(pin: string): Promise<{ valido: boolean; gerente?: SessaoOperador }> {
  const solicitante = await exigirSessao();
  const gerente = await conferirPin(pin, true, undefined, solicitante.id);
  return gerente ? { valido: true, gerente: { id: gerente.id, nome: gerente.nome, perfil: "GERENTE" } } : { valido: false };
}
export async function listarOperadoresAtivosAction() {
  return db.orm.public.Usuario.where({ ativo: true }).select("id", "nome", "perfil").all();
}