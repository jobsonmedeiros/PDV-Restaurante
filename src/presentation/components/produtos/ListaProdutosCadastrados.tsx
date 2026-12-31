"use client";

import { useEffect, useMemo, useState } from "react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { editarProdutoAction, excluirProdutoAction, type ProdutoGestao } from "@/actions/produtos";
import { alternarVaiParaEntregaAction } from "@/actions/produtos";
import { CamposEstoqueProduto } from "./CamposEstoqueProduto";
import { ChipsCategoriaComExclusao } from "./ChipsCategoriaComExclusao";
import { FiltrosListaProdutos } from "./FiltrosListaProdutos";

type AvisoProdutos = { tipo: "erro" | "sucesso"; texto: string };

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function ListaProdutosCadastrados({ produtos, categorias, aoExcluirCategoria, aoAviso, aoRecarregar }: {
  produtos: ProdutoGestao[];
  categorias: Array<{ id: number; nome: string }>;
  aoExcluirCategoria: (id: number) => void;
  aoAviso: (aviso: AvisoProdutos) => void;
  aoRecarregar: () => Promise<void>;
}) {
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");
  const [categoriaId, setCategoriaId] = useState(0);
  const [controlarEstoque, setControlarEstoque] = useState(false);
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [descricaoEmbalagem, setDescricaoEmbalagem] = useState("");
  const [imagemUrl, setImagemUrl] = useState("");
  const [busca, setBusca] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState<number | null>(null);

  const produtosFiltrados = useMemo(() => {
    const termo = normalizar(busca.trim());
    return produtos.filter((produto) =>
      (categoriaFiltro === null || produto.categoriaId === categoriaFiltro)
      && normalizar(produto.nome).includes(termo),
    );
  }, [produtos, busca, categoriaFiltro]);

  useEffect(() => {
    if (categoriaFiltro !== null && !categorias.some((categoria) => categoria.id === categoriaFiltro)) {
      setCategoriaFiltro(null);
    }
  }, [categorias, categoriaFiltro]);

  function iniciarEdicao(produto: ProdutoGestao) {
    setConfirmandoExclusaoId(null);
    setEditandoId(produto.id);
    setNome(produto.nome);
    setPreco((produto.precoCentavos / 100).toFixed(2).replace(".", ","));
    setCategoriaId(produto.categoriaId);
    setControlarEstoque(produto.controlarEstoque);
    setEstoqueMinimo(String(produto.estoqueMinimo));
    setDescricaoEmbalagem(produto.descricaoEmbalagem ?? "");
    setImagemUrl(produto.imagemUrl ?? "");
  }

  async function salvarEdicao(produto: ProdutoGestao) {
    const resultado = await editarProdutoAction({
      id: produto.id,
      nome,
      categoriaId,
      precoCentavos: CalculadoraFinanceira.converterTextoParaCentavos(preco),
      disponivel: produto.disponivel,
      controlarEstoque,
      estoqueMinimo: Number(estoqueMinimo),
      descricaoEmbalagem: descricaoEmbalagem.trim() || null,
      imagemUrl: imagemUrl.trim() || null,
    });
    if (!resultado.sucesso) {
      aoAviso({ tipo: "erro", texto: resultado.erro });
      return;
    }
    setEditandoId(null);
    await aoRecarregar();
  }

  async function excluirProduto(id: number) {
    const resultado = await excluirProdutoAction(id);
    setConfirmandoExclusaoId(null);
    if (!resultado.sucesso) {
      aoAviso({ tipo: "erro", texto: resultado.erro });
      return;
    }
    await aoRecarregar();
  }

  return (
    <div className="painel-itens-cadastrados lg:col-span-8 bg-white rounded-xl shadow p-4 space-y-2">
      <h2 className="font-black text-xs uppercase text-slate-800 border-b pb-2">
        Itens Cadastrados ({produtosFiltrados.length} de {produtos.length})
      </h2>
      <FiltrosListaProdutos busca={busca} aoBuscar={setBusca} categorias={categorias}
        categoriaFiltro={categoriaFiltro} aoFiltrarCategoria={setCategoriaFiltro} />
      <div className="lista-produtos-cadastrados divide-y text-xs">
        {produtosFiltrados.map((produto) => (
          <div key={produto.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2">
            {editandoId === produto.id ? (
              <div className="flex-1 flex flex-wrap items-center gap-2">
                <input type="text" value={nome} onChange={(evento) => setNome(evento.target.value)}
                  className="border rounded px-2 py-1 text-xs font-bold" />
                <input type="text" value={preco} onChange={(evento) => setPreco(evento.target.value)}
                  className="w-24 border rounded px-2 py-1 text-xs font-bold" />
                <ChipsCategoriaComExclusao categorias={categorias} selecionada={categoriaId}
                  aoSelecionar={setCategoriaId} aoExcluir={aoExcluirCategoria} tema="escuro" />
                <CamposEstoqueProduto controlarEstoque={controlarEstoque} aoAlterarControle={setControlarEstoque}
                  estoqueMinimo={estoqueMinimo} aoAlterarEstoqueMinimo={setEstoqueMinimo}
                  descricaoEmbalagem={descricaoEmbalagem} aoAlterarEmbalagem={setDescricaoEmbalagem}
                  imagemUrl={imagemUrl} aoAlterarImagem={setImagemUrl} />
                <button type="button" onClick={() => { void salvarEdicao(produto); }}
                  className="bg-emerald-600 text-white px-2.5 py-1 rounded font-bold cursor-pointer">Salvar</button>
                <button type="button" onClick={() => setEditandoId(null)}
                  className="bg-slate-200 px-2 py-1 rounded font-bold cursor-pointer">Cancelar</button>
              </div>
            ) : (
              <>
                <div>
                  <p className="font-bold text-slate-900">{produto.nome}</p>
                  <p className="text-[11px] text-slate-500">{produto.categoriaNome} • <strong className="text-emerald-700">
                    {CalculadoraFinanceira.formatarMoedaBRL(produto.precoCentavos)}
                  </strong></p>
                </div>
                <div className="flex gap-1.5">
                  {confirmandoExclusaoId === produto.id ? (
                    <>
                      <button type="button" onClick={() => { void excluirProduto(produto.id); }}
                        className="bg-red-600 text-white px-2.5 py-1 rounded font-bold cursor-pointer">Confirmar exclusão</button>
                      <button type="button" onClick={() => setConfirmandoExclusaoId(null)}
                        className="bg-slate-200 text-slate-800 px-2.5 py-1 rounded font-bold cursor-pointer">Cancelar</button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => iniciarEdicao(produto)}
                        className="bg-blue-100 text-blue-900 px-2.5 py-1 rounded font-bold cursor-pointer">Editar</button>
                      <button type="button" onClick={() => setConfirmandoExclusaoId(produto.id)}
                        className="bg-red-100 text-red-900 px-2.5 py-1 rounded font-bold cursor-pointer">Excluir</button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
        {!produtosFiltrados.length && <p className="py-4 text-center text-slate-500">Nenhum item corresponde aos filtros.</p>}
      </div>
    </div>
  );
}