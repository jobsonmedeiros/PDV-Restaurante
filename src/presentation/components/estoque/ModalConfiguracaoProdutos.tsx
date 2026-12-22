"use client";

import { useState } from "react";
import type { ProdutoConfiguravelEstoque } from "@/application/use-cases/ConsultarResumoEstoqueEVendasUseCase";
import { mensagemErroRespostaApi } from "@/presentation/services/mensagemErroRespostaApi";

interface ConfiguracaoFormulario {
  controlarEstoque: boolean;
  estoqueMinimo: string;
  descricaoEmbalagem: string;
  imagemUrl: string;
}

export function ModalConfiguracaoProdutos({ produtos, aoFechar, aoSalvar }: {
  produtos: ProdutoConfiguravelEstoque[];
  aoFechar: () => void;
  aoSalvar: () => void;
}) {
  const [configuracoes, setConfiguracoes] = useState(() => new Map<number, ConfiguracaoFormulario>(
    produtos.map((produto) => [produto.id, {
      controlarEstoque: produto.controlarEstoque,
      estoqueMinimo: String(produto.estoqueMinimo),
      descricaoEmbalagem: produto.descricaoEmbalagem ?? "",
      imagemUrl: produto.imagemUrl ?? "",
    }]),
  ));
  const [salvandoId, setSalvandoId] = useState<number | null>(null);
  const [salvoId, setSalvoId] = useState<number | null>(null);
  const [erro, setErro] = useState("");

  function atualizar(id: number, valores: Partial<ConfiguracaoFormulario>) {
    setSalvoId((atual) => atual === id ? null : atual);
    setConfiguracoes((atuais) => {
      const proximas = new Map(atuais);
      proximas.set(id, { ...proximas.get(id)!, ...valores });
      return proximas;
    });
  }

  async function salvar(id: number) {
    const config = configuracoes.get(id);
    if (!config || !/^\d+$/.test(config.estoqueMinimo)
      || Number(config.estoqueMinimo) > 2147483647) {
      setErro("O estoque mínimo deve ser um inteiro entre zero e 2.147.483.647.");
      return;
    }
    setSalvandoId(id);
    setErro("");
    try {
      const resposta = await fetch("/api/estoque/produto", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produtoId: id,
          controlarEstoque: config.controlarEstoque,
          estoqueMinimo: Number(config.estoqueMinimo),
          descricaoEmbalagem: config.descricaoEmbalagem.trim() || null,
          imagemUrl: config.imagemUrl.trim() || null,
        }),
      });
      if (!resposta.ok) throw new Error(await mensagemErroRespostaApi(resposta, "A configuração não foi salva."));
      setSalvoId(id);
      aoSalvar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível salvar a configuração.");
    } finally {
      setSalvandoId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3">
      <section role="dialog" aria-modal="true" aria-labelledby="titulo-config-estoque"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
          <div>
            <h2 id="titulo-config-estoque" className="text-lg font-bold text-slate-900">Configurar produtos</h2>
            <p className="text-sm text-slate-600">Ative o controle de estoque e defina alertas, embalagem e foto.</p>
          </div>
          <button type="button" onClick={aoFechar} aria-label="Fechar configuração"
            className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold text-slate-700">Fechar</button>
        </header>
        {erro && <p className="mx-4 mt-3 text-sm text-red-700" role="alert">{erro}</p>}
        <div className="space-y-3 overflow-y-auto p-4 sm:p-5">
          {produtos.map((produto) => {
            const config = configuracoes.get(produto.id);
            if (!config) return null;
            return (
              <form key={produto.id} onSubmit={(evento) => { evento.preventDefault(); void salvar(produto.id); }}
                className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h3 className="font-semibold text-slate-900">{produto.nome}</h3>
                    <p className="text-sm text-slate-600">{produto.categoriaNome}</p></div>
                  <label className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-slate-800">
                    <input type="checkbox" checked={config.controlarEstoque}
                      onChange={(evento) => atualizar(produto.id, { controlarEstoque: evento.target.checked })} />
                    Controlar estoque
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm font-medium text-slate-700">Estoque mínimo
                    <input type="number" min={0} step={1} value={config.estoqueMinimo}
                      onChange={(evento) => atualizar(produto.id, { estoqueMinimo: evento.target.value })}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" />
                  </label>
                  <label className="text-sm font-medium text-slate-700">Embalagem
                    <input value={config.descricaoEmbalagem}
                      onChange={(evento) => atualizar(produto.id, { descricaoEmbalagem: evento.target.value })}
                      placeholder="Ex.: pacote com 6 unidades"
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" />
                  </label>
                  <label className="text-sm font-medium text-slate-700">URL da foto
                    <input type="url" value={config.imagemUrl}
                      onChange={(evento) => atualizar(produto.id, { imagemUrl: evento.target.value })}
                      placeholder="https://..."
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" />
                  </label>
                </div>
                <div className="flex items-center justify-end gap-3">
                  {salvoId === produto.id && <span className="text-sm font-medium text-emerald-800" role="status">Salvo</span>}
                  <button type="submit" disabled={salvandoId === produto.id}
                    className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white">
                    {salvandoId === produto.id ? "Salvando…" : "Salvar produto"}
                  </button>
                </div>
              </form>
            );
          })}
        </div>
      </section>
    </div>
  );
}
