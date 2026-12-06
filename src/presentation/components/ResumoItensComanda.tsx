import type { ItemComandaResumo } from "@/actions/comandas";
export function ResumoItensComanda({ itens }: { itens: ItemComandaResumo[] }) {
  const ativos = itens.filter(item => !item.cancelado);
  const grupos = [
    { sigla: "A", itens: ativos.filter(item => /almoço|almoco|quentinha/i.test(item.nomeHistorico)) },
    { sigla: "SC", itens: ativos.filter(item => /suco/i.test(item.nomeHistorico)) },
    { sigla: "SB", itens: ativos.filter(item => /sobremesa|pudim|doce/i.test(item.nomeHistorico)) },
    { sigla: "BP", itens: ativos.filter(item => /refrigerante|água|agua|bebida/i.test(item.nomeHistorico)) },
  ];
  const gruposVisiveis = grupos.filter(grupo => grupo.itens.length > 0);
  const totalItens = ativos.reduce((soma, item) => soma + item.quantidade, 0);
  return <span className="flex flex-wrap gap-2">{gruposVisiveis.map(grupo => <span key={grupo.sigla} title={grupo.itens.map(item => item.quantidade + "x " + item.nomeHistorico + (item.observacao ? " — " + item.observacao : "")).join("; ")}>
    {grupo.sigla}: {grupo.itens.reduce((soma, item) => soma + item.quantidade, 0)}
    {grupo.sigla === "SC" && grupo.itens.map(item => <span className="block" key={item.id}>{item.quantidade}SC-{item.nomeHistorico.replace(/suco\s*/i, "")} {item.observacao}</span>)}
  </span>)}{!gruposVisiveis.length && <span>{totalItens ? `${totalItens} itens` : "Sem itens"}</span>}</span>;
}
