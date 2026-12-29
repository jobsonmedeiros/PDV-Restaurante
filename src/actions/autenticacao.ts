"use server";
import bcrypt from "bcryptjs";
import { db } from "@/prisma/db";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { criarSessao, exigirSessao, obterSessao, revogarSessao, type SessaoOperador } from "@/infrastructure/security/sessao";
import { criarChaveTentativaGerente, criarChaveTentativaLogin } from "@/infrastructure/security/IdentificadorTentativaAcesso";
export type { PerfilUsuario, SessaoOperador } from "@/infrastructure/security/sessao";

async function conferirPin(pin: string, somenteGerente: boolean, usuarioId?: number, solicitanteId?: number) {
  if (typeof pin !== "string" || !/^\d{4,8}$/.test(pin)) return null;
  if (usuarioId !== undefined && (!Number.isSafeInteger(usuarioId) || usuarioId < 1)) return null;
  return transacaoOperacional(async (transacao) => {
    let consulta = transacao.orm.public.Usuario.where({ ativo: true });
    if (somenteGerente) consulta = consulta.where({ perfil: "GERENTE" });
    if (usuarioId !== undefined) consulta = consulta.where({ id: usuarioId });
    const usuarios = await consulta.all();
    if (!usuarios.length) return null;

    let chave: string;
    if (somenteGerente) {
      if (solicitanteId === undefined) throw new Error("A sessão solicitante é necessária para limitar tentativas de gerente.");
      chave = criarChaveTentativaGerente(solicitanteId);
    } else {
      chave = criarChaveTentativaLogin(usuarioId);
    }
    const agora = new Date();
    const tentativa = await transacao.orm.public.TentativaAcesso.where({ chave }).first();
    const naJanela = tentativa && agora.getTime() - tentativa.inicioJanela.getTime() < 60000;
    if (naJanela && tentativa.quantidade >= (somenteGerente ? 10 : 30)) return null;
    const valores = { quantidade: naJanela ? tentativa.quantidade + 1 : 1, inicioJanela: naJanela ? tentativa.inicioJanela : agora };
    if (tentativa) await transacao.orm.public.TentativaAcesso.where({ chave }).update(valores);
    else await transacao.orm.public.TentativaAcesso.create({ chave, ...valores });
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
