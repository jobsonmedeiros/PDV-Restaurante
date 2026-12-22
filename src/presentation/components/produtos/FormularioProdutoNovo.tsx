"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { salvarNovoProdutoAction } from "@/actions/produtos";
import { CamposEstoqueProduto } from "./CamposEstoqueProduto";
import { ChipsCategoriaComExclusao } from "./ChipsCategoriaComExclusao";

type AvisoProdutos = { tipo: "erro" | "sucesso"; texto: string };

export function FormularioProdutoNovo({ categorias, aoExcluirCategoria, aoAviso, aoRecarregar }: {
  categorias: Array<{ id: number; nome: string }>;
  aoExcluirCategoria: (id: number) => void;
  aoAviso: (aviso: AvisoProdutos) => void;
  aoRecarregar: () => Promise<void>;
}) {
  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState(0);
  const [preco, setPreco] = useState("");
  const [controlarEstoque, setControlarEstoque] = useState(false);
  const [estoqueMinimo, setEstoqueMinimo] = useState("0");
  const [descricaoEmbalagem, setDescricaoEmbalagem] = useState("");
  const [imagemUrl, setImagemUrl] = useState("");

  useEffect(() => {
    if (!categorias.some((categoria) => categoria.id === categoriaId)) {
      setCategoriaId(categorias[0]?.id ?? 0);
    }
  }, [categorias, categoriaId]);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const resultado = await salvarNovoProdutoAction({
      nome,
      categoriaId,
      precoCentavos: CalculadoraFinanceira.converterTextoParaCentavos(preco),
      controlarEstoque,
      estoqueMinimo: Number(estoqueMinimo),
      descricaoEmbalagem: descricaoEmbalagem.trim() || null,
      imagemUrl: imagemUrl.trim() || null,
    });
    if (!resultado.sucesso) {
      aoAviso({ tipo: "erro", texto: resultado.erro || "Erro ao cadastrar." });
      return;
    }
    setNome("");
    setPreco("");
    setControlarEstoque(false);
    setEstoqueMinimo("0");
    setDescricaoEmbalagem("");
    setImagemUrl("");
    aoAviso({ tipo: "sucesso", texto: "Produto salvo com sucesso!" });
    await aoRecarregar();
  }

  return (
    <form onSubmit={salvar} className="bg-white rounded-xl shadow p-4 space-y-3">
      <h2 className="font-black text-xs uppercase text-slate-800">Cadastrar Novo Item</h2>
      <input type="text" placeholder="Nome do produto" value={nome}
        onChange={(evento) => setNome(evento.target.value)}
        className="w-full border rounded px-2.5 py-1.5 text-xs font-bold" />
      <ChipsCategoriaComExclusao categorias={categorias} selecionada={categoriaId}
        aoSelecionar={setCategoriaId} aoExcluir={aoExcluirCategoria} />
      <input type="text" placeholder="Preço R$ (ex: 8,00)" value={preco}
        onChange={(evento) => setPreco(evento.target.value)}
        className="w-full border rounded px-2.5 py-1.5 text-xs font-bold" />
      <CamposEstoqueProduto controlarEstoque={controlarEstoque} aoAlterarControle={setControlarEstoque}
        estoqueMinimo={estoqueMinimo} aoAlterarEstoqueMinimo={setEstoqueMinimo}
        descricaoEmbalagem={descricaoEmbalagem} aoAlterarEmbalagem={setDescricaoEmbalagem}
        imagemUrl={imagemUrl} aoAlterarImagem={setImagemUrl} />
      <button type="submit" disabled={!categorias.length}
        className="w-full bg-emerald-600 text-white py-2 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-50">
        Salvar Produto
      </button>
    </form>
  );
}
