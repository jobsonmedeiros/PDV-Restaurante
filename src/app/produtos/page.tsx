"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { criarCategoriaAction } from "@/actions/pagamentos";
import {
  listarCardapioGestaoAction,
  excluirCategoriaCatalogoAction,
  type ProdutoGestao,
} from "@/actions/produtos";
import { NavegacaoCadastros } from "@/presentation/components/NavegacaoCadastros";
import { FormularioProdutoNovo } from "@/presentation/components/produtos/FormularioProdutoNovo";
import { ListaProdutosCadastrados } from "@/presentation/components/produtos/ListaProdutosCadastrados";

export default function PaginaGestaoProdutos() {
  const router = useRouter();
  const [categorias, setCategorias] = useState<Array<{ id: number; nome: string }>>([]);
  const [produtos, setProdutos] = useState<ProdutoGestao[]>([]);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [novaCategoria, setNovaCategoria] = useState("");

  const carregar = useCallback(async () => {
    const dados = await listarCardapioGestaoAction();
    setCategorias(dados.categorias);
    setProdutos(dados.produtos);
    setAviso(null);
  }, []);

  useEffect(() => {
    carregar().catch(() => setAviso({ tipo: "erro", texto: "Faça login como caixa ou gerente para acessar o catálogo." }));
  }, [carregar]);

  async function handleCriarCategoria(e: React.FormEvent) {
    e.preventDefault();
    const res = await criarCategoriaAction(novaCategoria);
    if (!res.sucesso) {
      setAviso({ tipo: "erro", texto: res.erro || "Erro ao criar categoria." });
      return;
    }
    setNovaCategoria("");
    setAviso({ tipo: "sucesso", texto: "Categoria criada!" });
    await carregar();
  }

  async function handleExcluirCategoria(categoriaId: number) {
    const resultado = await excluirCategoriaCatalogoAction(categoriaId);
    if (!resultado.sucesso) {
      setAviso({ tipo: "erro", texto: resultado.erro });
      return;
    }
    await carregar();
    setAviso({ tipo: "sucesso", texto: "Categoria excluída." });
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

          <FormularioProdutoNovo categorias={categorias} aoExcluirCategoria={handleExcluirCategoria}
            aoAviso={setAviso} aoRecarregar={carregar} />
        </div>

        <ListaProdutosCadastrados produtos={produtos} categorias={categorias}
          aoExcluirCategoria={handleExcluirCategoria} aoAviso={setAviso} aoRecarregar={carregar} />
      </div>
    </div>
  );
}
