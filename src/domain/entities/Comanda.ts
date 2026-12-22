import { validarInteiro } from "../services/Validacao";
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
    public readonly sincronizado: boolean = false,
    public readonly sincronizadoEm: Date | null = null,
  ) {
    this.itens = [...itensIniciais];
  }

  public listarItens(): ReadonlyArray<ItemComanda> {
    return [...this.itens];
  }

  /** Agrupa a exibição sem alterar autoria, preço histórico ou IDs para remoção. */
  public listarItensAgrupados(): Array<ItemComanda & { subtotalCentavos: number; itemRemocao: ItemComanda }> {
    const grupos = new Map<string, ItemComanda & { subtotalCentavos: number; itemRemocao: ItemComanda }>();
    for (const item of this.itens) {
      const chave = JSON.stringify([item.produto.id, item.produto.nome, item.produto.precoCentavos, item.inseridoPorId]);
      const grupo = grupos.get(chave);
      if (grupo) {
        grupo.quantidade += item.quantidade;
        grupo.subtotalCentavos += this.calcularSubtotalItemCentavos(item.id);
        grupo.itemRemocao = item;
      } else {
        grupos.set(chave, { ...item, subtotalCentavos: this.calcularSubtotalItemCentavos(item.id), itemRemocao: item });
      }
    }
    return [...grupos.values()];
  }

  public calcularTotalCentavos(): number {
    return this.itens.reduce(
      (acumulador, item) =>
        acumulador + item.produto.precoCentavos * item.quantidade,
      0,
    );
  }

  public calcularSubtotalItemCentavos(itemId: string): number {
    const item = this.itens.find((item) => item.id === itemId);
    if (!item) throw new Error("Item não encontrado.");
    return item.produto.precoCentavos * item.quantidade;
  }

  public adicionarItem(item: ItemComanda): void {
    validarInteiro(item.quantidade, "Quantidade", 1, 10000);
    this.itens.push(item);
  }

  public adicionarOuIncrementarItem(novoItem: ItemComanda): void {
    validarInteiro(novoItem.quantidade, "Quantidade", 1, 10000);
    const existente = this.itens.find(
      (i) =>
        i.produto.id === novoItem.produto.id &&
        i.inseridoPorId === novoItem.inseridoPorId &&
        i.produto.precoCentavos === novoItem.produto.precoCentavos &&
        i.produto.nome === novoItem.produto.nome,
    );
    if (existente) {
      validarInteiro(
        existente.quantidade + novoItem.quantidade,
        "Quantidade",
        1,
        10000,
      );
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
