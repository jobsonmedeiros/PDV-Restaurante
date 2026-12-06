import { ErroRegra } from "@/domain/services/ErroRegra";
export async function executarAcao<T>(executar: () => Promise<T>): Promise<T | { sucesso: false; erro: string; resultadoIncerto?: boolean }> {
  try { return await executar(); }
  catch (erro) {
    if (erro instanceof ErroRegra) return { sucesso: false, erro: erro.message };
    console.error("Falha na operação do PDV:", erro);
    return { sucesso: false, resultadoIncerto: true, erro: "O servidor não confirmou o resultado. Verifique a operação antes de repetir." };
  }
}
