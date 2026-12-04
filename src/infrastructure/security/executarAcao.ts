import { ErroRegra } from "@/domain/services/ErroRegra";
export async function executarAcao<T>(executar: () => Promise<T>): Promise<T | { sucesso: false; erro: string }> {
  try { return await executar(); }
  catch (erro) {
    if (erro instanceof ErroRegra) return { sucesso: false, erro: erro.message };
    console.error("Falha na operação do PDV:", erro);
    return { sucesso: false, erro: "Não foi possível concluir. Nenhum lançamento desta operação foi gravado. Tente novamente." };
  }
}
