import type { MovimentacaoNota, RegistroPagamentoEletronico } from "@/domain/services/CalculadoraFinanceira";
import { validarInteiro, validarTexto } from "@/domain/services/Validacao";
import { ErroRegra } from "@/domain/services/ErroRegra";

export interface DadosVenda {
  chaveOperacao: string;
  modoOperacao: "COMANDA_PAPEL" | "PEDIDOS_SALAO";
  comandaSalaoId?: number;
  versaoComanda?: number;
  numeroComandaPapel?: string;
  vendaBalcao?: boolean;
  numeroMesa: number | null;
  itens: Array<{ produtoId: number; quantidade: number; precoUnitarioCentavos: number }>;
  pagamentosEletronicos: RegistroPagamentoEletronico[];
  movimentacoesNotas: MovimentacaoNota[];
}
export interface ResultadoVenda { sucesso: true; comandaId: number; codigoDiario: string; trocoCentavos: number }
export interface RepositorioVendasPort { registrar(dados: DadosVenda): Promise<ResultadoVenda> }
export class RegistrarVendaUseCase {
  constructor(private readonly repositorio: RepositorioVendasPort) {}
  executar(dados: DadosVenda) {
    if (!dados || typeof dados !== "object") throw new ErroRegra("Venda inválida.");
    validarTexto(dados.chaveOperacao, "identificador da operação", 100);
    if (!/^[a-f0-9-]{36}$/i.test(dados.chaveOperacao)) throw new ErroRegra("Identificador da operação inválido.");
    if (!["COMANDA_PAPEL", "PEDIDOS_SALAO"].includes(dados.modoOperacao)) throw new ErroRegra("Modo de operação inválido.");
    if (dados.vendaBalcao !== undefined && typeof dados.vendaBalcao !== "boolean") throw new ErroRegra("Tipo de venda inválido.");
    if (dados.vendaBalcao && (dados.modoOperacao !== "COMANDA_PAPEL" || dados.comandaSalaoId !== undefined
      || dados.numeroMesa !== null || (dados.numeroComandaPapel !== undefined && dados.numeroComandaPapel !== ""))) {
      throw new ErroRegra("Venda de balcão deve ser avulsa, sem mesa nem comanda vinculada.");
    }
    if (!Array.isArray(dados.itens) || dados.itens.length === 0 || dados.itens.length > 500) throw new ErroRegra("Adicione entre 1 e 500 itens.");
    for (const item of dados.itens) {
      if (!item) throw new ErroRegra("Item inválido.");
      validarInteiro(item.produtoId, "Produto");
      validarInteiro(item.quantidade, "Quantidade", 1, 10000);
      validarInteiro(item.precoUnitarioCentavos, "Preço");
    }
    return this.repositorio.registrar(dados);
  }
}
