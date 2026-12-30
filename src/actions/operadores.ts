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

const PADRAO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listarAreasEquipeAction() {
  await exigirSessao(["GERENTE"]);
  return db.orm.public.AreaEquipe
    .select("id", "nome", "ativa")
    .where({ ativa: true })
    .orderBy((a) => a.nome.asc())
    .all();
}

export async function criarAreaEquipeAction(nomeBruto: string) {
  return executarAcao(async () => {
    const solicitante = await exigirSessao(["GERENTE"]);
    const nome = validarTexto(nomeBruto, "nome da área", 60);
    return transacaoOperacional(async (transacao) => {
      const existentes = await transacao.orm.public.AreaEquipe.all();
      if (existentes.some((a) => a.nome.trim().toLowerCase() === nome.toLowerCase())) {
        throw new ErroRegra("Já existe uma área com esse nome.");
      }
      const area = await transacao.orm.public.AreaEquipe.create({ nome, ativa: true });
      await registrarEventoComanda(transacao, solicitante.id, "GESTAO_AREA_EQUIPE", {
        operacao: "CRIAR",
        areaId: area.id,
        nome: area.nome,
      });
      return { sucesso: true as const, area: { id: area.id, nome: area.nome, ativa: area.ativa } };
    });
  });
}

export async function excluirAreaEquipeAction(areaId: string) {
  return executarAcao(async () => {
    const solicitante = await exigirSessao(["GERENTE"]);
    if (!PADRAO_UUID.test(areaId)) throw new ErroRegra("Área inválida.");
    return transacaoOperacional(async (transacao) => {
      const area = await transacao.orm.public.AreaEquipe.where({ id: areaId }).first();
      if (!area) throw new ErroRegra("Área não encontrada.");
      const vinculado = await transacao.orm.public.Usuario.where({ areaId }).first();
      if (vinculado) {
        throw new ErroRegra("Há funcionários vinculados a esta área. Mova-os antes de apagar.");
      }
      await transacao.orm.public.AreaEquipe.where({ id: areaId }).deleteAll();
      await registrarEventoComanda(transacao, solicitante.id, "GESTAO_AREA_EQUIPE", {
        operacao: "EXCLUIR",
        areaId,
        nome: area.nome,
      });
      return { sucesso: true as const };
    });
  });
}

export async function listarOperadoresGestaoAction() {
  await exigirSessao(["GERENTE"]);
  return db.orm.public.Usuario
    .select("id", "nome", "perfil", "ativo", "areaId")
    .orderBy((u) => u.id.asc())
    .all();
}

export async function salvarOperadorAction(dados: {
  id?: number;
  nome: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  areaId?: string | null;
  novoPin: string;
  pinGerente: string;
}) {
  return executarAcao(async () => {
    const solicitante = await exigirSessao(["GERENTE"]);
    const nome = validarTexto(dados.nome, "nome do operador", 100);
    if (!["GERENTE", "CAIXA", "GARCOM", "COZINHA", "BUFE"].includes(dados.perfil) || typeof dados.ativo !== "boolean") {
      throw new ErroRegra("Perfil inválido.");
    }
    if (dados.id !== undefined) validarInteiro(dados.id, "Operador");
    const areaId = dados.areaId && dados.areaId.trim() ? dados.areaId.trim() : null;
    if (areaId && !PADRAO_UUID.test(areaId)) throw new ErroRegra("Área selecionada inválida.");
    if ((!dados.id || dados.novoPin) && !pinSeguro(dados.novoPin)) {
      throw new ErroRegra("Use um PIN numérico de 4 a 8 dígitos.");
    }
    const autorizacao = await validarPinGerenteAction(dados.pinGerente);
    if (!autorizacao.valido) throw new ErroRegra("PIN do gerente inválido ou limite atingido.");
    const novoHash = dados.novoPin ? await bcrypt.hash(dados.novoPin, 12) : undefined;
    return transacaoOperacional(async (transacao) => {
      if (areaId) {
        const areaExiste = await transacao.orm.public.AreaEquipe.where({ id: areaId, ativa: true }).first();
        if (!areaExiste) throw new ErroRegra("Área selecionada não encontrada.");
      }
      const usuarios = await transacao.orm.public.Usuario.all();
      const anterior = dados.id ? usuarios.find((u) => u.id === dados.id) : null;
      if (dados.id && !anterior) throw new ErroRegra("Operador inexistente.");
      if (anterior?.id === solicitante.id && (!dados.ativo || dados.perfil !== "GERENTE")) {
        throw new ErroRegra("Você não pode remover seu próprio acesso de gerente.");
      }
      if (
        anterior?.perfil === "GERENTE" &&
        (!dados.ativo || dados.perfil !== "GERENTE") &&
        usuarios.filter((u) => u.ativo && u.perfil === "GERENTE").length <= 1
      ) {
        throw new ErroRegra("Mantenha ao menos um gerente ativo.");
      }
      for (const usuario of usuarios) {
        if (dados.novoPin && usuario.id !== dados.id && (await bcrypt.compare(dados.novoPin, usuario.pinHash))) {
          throw new ErroRegra("Escolha outro PIN. Ele já está em uso.");
        }
      }
      const valores = {
        nome,
        perfil: dados.perfil,
        ativo: dados.ativo,
        areaId,
        ...(novoHash ? { pinHash: novoHash } : {}),
      };
      const operador = anterior
        ? await transacao.orm.public.Usuario.where({ id: anterior.id }).update(valores)
        : await transacao.orm.public.Usuario.create({ ...valores, pinHash: novoHash! });
      if (anterior) await transacao.orm.public.SessaoAcesso.where({ usuarioId: anterior.id }).deleteAll();
      await registrarEventoComanda(transacao, solicitante.id, "GESTAO_OPERADOR", {
        operadorId: operador!.id,
        nome,
        perfil: dados.perfil,
        ativo: dados.ativo,
        areaId,
        pinAlterado: Boolean(novoHash),
      });
      return { sucesso: true as const };
    });
  });
}