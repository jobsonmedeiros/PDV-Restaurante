"use server";
import bcrypt from "bcryptjs";
import { db } from "@/prisma/db";
import { exigirSessao, type PerfilUsuario } from "@/infrastructure/security/sessao";
import { validarPinGerenteAction } from "./autenticacao";
import { executarAcao } from "@/infrastructure/security/executarAcao";
import { transacaoOperacional } from "@/infrastructure/database/transacao";
import { registrarEventoComanda } from "@/infrastructure/database/comandas";
import { validarTexto, validarInteiro } from "@/domain/services/Validacao";
import { pinSeguro } from "@/domain/services/PoliticaPin";
import { ErroRegra } from "@/domain/services/ErroRegra";

export async function listarOperadoresGestaoAction() {
  await exigirSessao(["GERENTE"]);
  return db.orm.public.Usuario.select("id", "nome", "perfil", "ativo").orderBy(u => u.id.asc()).all();
}
export async function salvarOperadorAction(dados: { id?: number; nome: string; perfil: PerfilUsuario; ativo: boolean; novoPin: string; pinGerente: string }) {
  return executarAcao(async () => {
    const solicitante = await exigirSessao(["GERENTE"]);
    const nome = validarTexto(dados.nome, "nome do operador", 100);
    if (!["GERENTE", "CAIXA", "GARCOM", "COZINHA", "BUFE"].includes(dados.perfil) || typeof dados.ativo !== "boolean") throw new ErroRegra("Perfil inválido.");
    if (dados.id !== undefined) validarInteiro(dados.id, "Operador");
    if ((!dados.id || dados.novoPin) && !pinSeguro(dados.novoPin)) throw new ErroRegra("Use um PIN numérico de 4 a 8 dígitos.");
    const autorizacao = await validarPinGerenteAction(dados.pinGerente);
    if (!autorizacao.valido) throw new ErroRegra("PIN do gerente inválido ou limite atingido.");
    const novoHash = dados.novoPin ? await bcrypt.hash(dados.novoPin, 12) : undefined;
    return transacaoOperacional(async transacao => {
      const usuarios = await transacao.orm.public.Usuario.all();
      const anterior = dados.id ? usuarios.find(u => u.id === dados.id) : null;
      if (dados.id && !anterior) throw new ErroRegra("Operador inexistente.");
      if (anterior?.id === solicitante.id && (!dados.ativo || dados.perfil !== "GERENTE")) throw new ErroRegra("Você não pode remover seu próprio acesso de gerente.");
      if (anterior?.perfil === "GERENTE" && (!dados.ativo || dados.perfil !== "GERENTE") && usuarios.filter(u => u.ativo && u.perfil === "GERENTE").length <= 1) throw new ErroRegra("Mantenha ao menos um gerente ativo.");
      for (const usuario of usuarios) if (dados.novoPin && usuario.id !== dados.id && await bcrypt.compare(dados.novoPin, usuario.pinHash)) throw new ErroRegra("Escolha outro PIN. Ele já está em uso.");
      const valores = { nome, perfil: dados.perfil, ativo: dados.ativo, ...(novoHash ? { pinHash: novoHash } : {}) };
      const operador = anterior ? await transacao.orm.public.Usuario.where({ id: anterior.id }).update(valores)
        : await transacao.orm.public.Usuario.create({ ...valores, pinHash: novoHash! });
      if (anterior) await transacao.orm.public.SessaoAcesso.where({ usuarioId: anterior.id }).deleteAll();
      await registrarEventoComanda(transacao, solicitante.id, "GESTAO_OPERADOR", { operadorId: operador!.id, nome, perfil: dados.perfil, ativo: dados.ativo, pinAlterado: Boolean(novoHash) });
      return { sucesso: true as const };
    });
  });
}
