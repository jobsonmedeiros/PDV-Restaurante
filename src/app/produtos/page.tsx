"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { criarCategoriaAction } from "@/actions/pagamentos";
import {
  listarCardapioGestaoAction,
  salvarNovoProdutoAction,
  editarProdutoAction,
  excluirProdutoAction,
  ProdutoGestao,
} from "@/actions/produtos";
import { NavegacaoCadastros } from "@/presentation/components/NavegacaoCadastros";

export default function PaginaGestaoProdutos() {
  const router = useRouter();
  const [categorias, setCategorias] = useState<Array<{ id: number; nome: string }>>([]);
  const [produtos, setProdutos] = useState<ProdutoGestao[]>([]);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);

  const [novaCategoria, setNovaCategoria] = useState("");
  const [nomeProd, setNomeProd] = useState("");
  const [categoriaIdProd, setCategoriaIdProd] = useState<number>(0);
  const [precoProd, setPrecoProd] = useState("");

  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editPreco, setEditPreco] = useState("");
  const [editCatId, setEditCatId] = useState<number>(0);

  const carregar = useCallback(async () => {
    const dados = await listarCardapioGestaoAction();
    setCategorias(dados.categorias);
    setProdutos(dados.produtos);
    if (dados.categorias.length > 0 && categoriaIdProd === 0) {
      setCategoriaIdProd(dados.categorias[0].id);
    }
  }, [categoriaIdProd]);

  useEffect(() => {
    listarCardapioGestaoAction().then(dados => {
      setCategorias(dados.categorias); setProdutos(dados.produtos);
      setCategoriaIdProd(atual => atual || dados.categorias[0]?.id || 0);
    }).catch(() => setAviso({ tipo: "erro", texto: "Faça login como caixa ou gerente para acessar o catálogo." }));
  }, []);

  async function handleCriarCategoria(e: React.FormEvent) {
    e.preventDefault();
    const res = await criarCategoriaAction(novaCategoria);
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao criar categoria." });
      return;
    }
    setNovaCategoria("");
    setAviso({ tipo: "sucesso", texto: "Categoria criada!" });
    carregar();
  }

  async function handleCriarProduto(e: React.FormEvent) {
    e.preventDefault();
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(precoProd);
    const res = await salvarNovoProdutoAction({
      nome: nomeProd,
      categoriaId: categoriaIdProd || categorias[0]?.id,
      precoCentavos: centavos,
    });
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao cadastrar." });
      return;
    }
    setNomeProd("");
    setPrecoProd("");
    setAviso({ tipo: "sucesso", texto: "Produto salvo com sucesso!" });
    carregar();
  }
  return (
    <div className="pagina-produtos min-h-screen bg-slate-100 p-4 space-y-4">
      <header className="bg-white rounded-xl shadow p-3 flex justify-between items-center">
        <div>
          <h1 className="text-lg font-black text-slate-900">Produtos e categorias</h1>
          <p className="text-xs text-slate-500">Alterações de preço valem apenas para novos pedidos (vendas antigas ficam preservadas)</p>
        </div>
        <button type="button" onClick={() => router.push("/pdv")} className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer">
          Voltar ao PDV
        </button>
      </header>

      <NavegacaoCadastros />

      {aviso && (
        <div className={`p-2.5 rounded-xl text-xs font-bold flex justify-between ${aviso.tipo === "erro" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>
          <span>{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} className="underline cursor-pointer">Fechar</button>
        </div>
      )}

      <div className="grade-gestao-produtos grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="coluna-formularios-produto lg:col-span-4 space-y-4">
          <form onSubmit={handleCriarCategoria} className="bg-white rounded-xl shadow p-4 space-y-2">
            <h2 className="font-black text-xs uppercase text-slate-800">Nova Categoria</h2>
            <div className="flex gap-2">
              <input type="text" placeholder="Ex: Sucos Naturais" value={novaCategoria} onChange={(e) => setNovaCategoria(e.target.value)} className="flex-1 border rounded px-2.5 py-1.5 text-xs" />
              <button type="submit" className="bg-slate-900 text-white px-3 py-1.5 rounded text-xs font-bold cursor-pointer">+ Criar</button>
            </div>
          </form>

          <form onSubmit={handleCriarProduto} className="bg-white rounded-xl shadow p-4 space-y-3">
            <h2 className="font-black text-xs uppercase text-slate-800">Cadastrar Novo Item</h2>
            <input type="text" placeholder="Nome do produto" value={nomeProd} onChange={(e) => setNomeProd(e.target.value)} className="w-full border rounded px-2.5 py-1.5 text-xs font-bold" />
            <div className="flex flex-wrap gap-1">
              {categorias.map((c) => (
                <button key={c.id} type="button" onClick={() => setCategoriaIdProd(c.id)} className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${categoriaIdProd === c.id ? "bg-emerald-600 text-white" : "bg-slate-100"}`}>
                  {c.nome}
                </button>
              ))}
            </div>
            <input type="text" placeholder="Preço R$ (ex: 8,00)" value={precoProd} onChange={(e) => setPrecoProd(e.target.value)} className="w-full border rounded px-2.5 py-1.5 text-xs font-bold" />
            <button type="submit" className="w-full bg-emerald-600 text-white py-2 rounded-lg text-xs font-extrabold cursor-pointer">
              Salvar Produto
            </button>
          </form>
        </div>

        <div className="painel-itens-cadastrados lg:col-span-8 bg-white rounded-xl shadow p-4 space-y-2">
          <h2 className="font-black text-xs uppercase text-slate-800 border-b pb-2">Itens Cadastrados ({produtos.length})</h2>
          <div className="lista-produtos-cadastrados divide-y text-xs">
            {produtos.map((p) => (
              <div key={p.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2">
                {editandoId === p.id ? (
                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    <input type="text" value={editNome} onChange={(e) => setEditNome(e.target.value)} className="border rounded px-2 py-1 text-xs font-bold" />
                    <input type="text" value={editPreco} onChange={(e) => setEditPreco(e.target.value)} className="w-24 border rounded px-2 py-1 text-xs font-bold" />
                    <div className="flex flex-wrap gap-1">
                      {categorias.map((c) => (
                        <button key={c.id} type="button" onClick={() => setEditCatId(c.id)} className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${editCatId === c.id ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
                          {c.nome}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const centavos = CalculadoraFinanceira.converterTextoParaCentavos(editPreco);
                        const resultado = await editarProdutoAction({ id: p.id, nome: editNome, categoriaId: editCatId, precoCentavos: centavos, disponivel: p.disponivel });
                        if (!resultado.sucesso) { setAviso({ tipo: "erro", texto: resultado.erro }); return; }
                        setEditandoId(null);
                        carregar();
                      }}
                      className="bg-emerald-600 text-white px-2.5 py-1 rounded font-bold cursor-pointer"
                    >
                      Salvar
                    </button>
                    <button type="button" onClick={() => setEditandoId(null)} className="bg-slate-200 px-2 py-1 rounded font-bold cursor-pointer">Cancelar</button>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="font-bold text-slate-900">{p.nome}</p>
                      <p className="text-[11px] text-slate-500">{p.categoriaNome} • <strong className="text-emerald-700">{CalculadoraFinanceira.formatarMoedaBRL(p.precoCentavos)}</strong></p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditandoId(p.id);
                          setEditNome(p.nome);
                          setEditPreco((p.precoCentavos / 100).toFixed(2).replace(".", ","));
                          setEditCatId(p.categoriaId);
                        }}
                        className="bg-blue-100 text-blue-900 px-2.5 py-1 rounded font-bold cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const resultado = await excluirProdutoAction(p.id);
                          if (!resultado.sucesso) { setAviso({ tipo: "erro", texto: resultado.erro }); return; }
                          carregar();
                        }}
                        className="bg-red-100 text-red-900 px-2.5 py-1 rounded font-bold cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
