import type { Transacao } from "./transacao";
import { ErroRegra } from "@/domain/services/ErroRegra";
import { validarInteiro } from "@/domain/services/Validacao";

/** Chamado somente dentro da transação que bloqueou ConfiguracaoRestaurante. */
export async function gerarCodigoDiario(transacao: Transacao, tipo: "A" | "S") {
  const data = new Date();
  const prefixo =
    tipo +
    String(data.getFullYear()).slice(-2) +
    String(data.getMonth() + 1).padStart(2, "0") +
    String(data.getDate()).padStart(2, "0");
  const ultima = await transacao.orm.public.Comanda.where((comanda) =>
    comanda.codigoDiario.gte(prefixo + "-"),
  )
    .where((comanda) => comanda.codigoDiario.lt(prefixo + "."))
    .orderBy((comanda) => comanda.codigoDiario.desc())
    .first();
  const proximo = ultima ? Number(ultima.codigoDiario.split("-")[1]) + 1 : 1;
  validarInteiro(proximo, "Sequência diária", 1, 9999);
  return prefixo + "-" + String(proximo).padStart(4, "0");
}

export async function validarMesa(transacao: Transacao, numero: number | null) {
  if (numero === null) return null;
  const configuracao = await transacao.orm.public.ConfiguracaoRestaurante.where(
    { id: 1 },
  ).first();
  if (!configuracao)
    throw new ErroRegra("Configure o restaurante antes de operar.");
  validarInteiro(numero, "Mesa", 1, configuracao.totalMesas);
  const mesa = await transacao.orm.public.Mesa.where({
    numero,
    ativa: true,
  }).first();
  if (!mesa) throw new ErroRegra("Mesa inexistente ou inativa.");
  return mesa.id;
}

export async function obterTurnoAberto(transacao: Transacao) {
  const turno = await transacao.orm.public.TurnoCaixa.where({
    status: "ABERTO",
  }).first();
  if (!turno)
    throw new ErroRegra(
      "Abra ou desbloqueie o turno de caixa antes de operar.",
    );
  return turno;
}

export async function registrarEventoComanda(
  transacao: Transacao,
  usuarioId: number,
  acao: string,
  detalhes: object,
) {
  await transacao.orm.public.LogAuditoria.create({
    usuarioId,
    acao,
    detalhes: JSON.stringify(detalhes),
  });
}
