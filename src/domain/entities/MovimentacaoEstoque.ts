import { ErroRegra } from "../services/ErroRegra";
import { validarInteiro } from "../services/Validacao";

export type TipoMovimentacaoEstoque = "ENTRADA" | "SAIDA_VENDA" | "AJUSTE";

export interface DadosMovimentacaoEstoque {
  readonly id: string;
  readonly produtoId: number;
  readonly tipo: TipoMovimentacaoEstoque;
  readonly quantidade: number;
  readonly variacaoEstoque?: number | null;
  readonly observacao?: string | null;
  readonly criadoEm?: Date;
  readonly sincronizado?: boolean;
  readonly sincronizadoEm?: Date | null;
}

export class MovimentacaoEstoque {
  public readonly id: string;
  public readonly produtoId: number;
  public readonly tipo: TipoMovimentacaoEstoque;
  public readonly quantidade: number;
  public readonly variacaoEstoque: number | null;
  public readonly observacao: string | null;
  public readonly criadoEm: Date;
  public readonly sincronizado: boolean;
  public readonly sincronizadoEm: Date | null;

  constructor(dados: DadosMovimentacaoEstoque) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dados.id)) {
      throw new ErroRegra("O identificador da movimentação deve ser um UUID válido.");
    }
    validarInteiro(dados.produtoId, "Produto");
    if (!["ENTRADA", "SAIDA_VENDA", "AJUSTE"].includes(dados.tipo)) {
      throw new ErroRegra("Tipo de movimentação de estoque inválido.");
    }
    validarInteiro(dados.quantidade, "Quantidade");
    if (dados.variacaoEstoque != null
      && (!Number.isSafeInteger(dados.variacaoEstoque)
        || dados.variacaoEstoque === 0
        || Math.abs(dados.variacaoEstoque) !== dados.quantidade)) {
      throw new ErroRegra("A variação de estoque deve corresponder à quantidade movimentada.");
    }

    this.id = dados.id;
    this.produtoId = dados.produtoId;
    this.tipo = dados.tipo;
    this.quantidade = dados.quantidade;
    this.variacaoEstoque = dados.variacaoEstoque ?? null;
    this.observacao = dados.observacao ?? null;
    this.criadoEm = dados.criadoEm ?? new Date();
    this.sincronizado = dados.sincronizado ?? false;
    this.sincronizadoEm = dados.sincronizadoEm ?? null;
  }
}
