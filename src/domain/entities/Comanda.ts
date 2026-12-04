import { Produto } from "./Produto";

export interface ItemComanda {
  readonly id: string;
  readonly produto: Produto;
  quantidade: number;
  readonly inseridoPorId: number;
  readonly inseridoPorNome: string;
}

export class Comanda {
  private itens: ItemComanda[];

  constructor(
    public readonly id: number,
    public readonly numeroComanda: string,
    public readonly numeroMesa: number | null,
    public readonly nomeCliente: string,
    itensIniciais: ItemComanda[] = [],
    public readonly versao: number = 0,
  ) {
    this.itens = [...itensIniciais];
  }

  public listarItens(): ReadonlyArray<ItemComanda> {
    return [...this.itens];
  }

  public calcularTotalCentavos(): number {
    return this.itens.reduce(
      (acumulador, item) =>
        acumulador + item.produto.precoCentavos * item.quantidade,
      0,
    );
  }

  public calcularSubtotalItemCentavos(itemId: string): number {
    const item = this.itens.find(item => item.id === itemId);
    if (!item) throw new Error("Item não encontrado.");
    return item.produto.precoCentavos * item.quantidade;
  }

  public adicionarItem(item: ItemComanda): void {
    if (item.quantidade <= 0) {
      throw new Error("A quantidade do item deve ser maior que zero.");
    }
    this.itens.push(item);
  }

  public adicionarOuIncrementarItem(novoItem: ItemComanda): void {
    const existente = this.itens.find(
      (i) =>
        i.produto.id === novoItem.produto.id &&
        i.inseridoPorId === novoItem.inseridoPorId,
    );
    if (existente) {
      existente.quantidade += novoItem.quantidade;
      return;
    }
    this.itens.push(novoItem);
  }

  public verificarExigeAutorizacaoParaRemover(
    itemId: string,
    usuarioSolicitanteId: number,
  ): boolean {
    const item = this.itens.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item não encontrado na comanda.");
    }
    return item.inseridoPorId !== usuarioSolicitanteId;
  }

  public removerItem(itemId: string): void {
    const indice = this.itens.findIndex((i) => i.id === itemId);
    if (indice === -1) {
      throw new Error("Item não encontrado para remoção.");
    }
    this.itens.splice(indice, 1);
  }
}
