"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Motorbike,
  Plus,
  Search,
  ShoppingBag,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  obterCardapioPublicoAction,
  type CategoriaCardapio,
  type ProdutoCardapio,
  type TaxaBairroCardapio,
} from "@/actions/cardapio";

const WHATSAPP_RESTAURANTE = "5583981841310";

type TipoRecebimento = "ENTREGA" | "RETIRADA";
type FormaPagamento = "PIX" | "DINHEIRO" | "CARTAO";

function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function FotoProduto({ url, nome }: { url: string | null; nome: string }) {
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    setFalhou(false);
  }, [url]);

  return (
    <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#e9dec7] bg-white text-[#8c6b2f]">
      {url && !falhou ? (
        <img
          src={url}
          alt={nome}
          className="h-full w-full object-contain p-1"
          onError={() => setFalhou(true)}
        />
      ) : (
        <UtensilsCrossed size={24} aria-label={`Sem foto para ${nome}`} />
      )}
    </div>
  );
}

export default function CardapioPublicoPage() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [categorias, setCategorias] = useState<CategoriaCardapio[]>([]);
  const [produtos, setProdutos] = useState<ProdutoCardapio[]>([]);
  const [taxas, setTaxas] = useState<TaxaBairroCardapio[]>([]);

  const [categoriaAtiva, setCategoriaAtiva] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [carrinho, setCarrinho] = useState<Record<number, number>>({});
  const [sacolaAberta, setSacolaAberta] = useState(false);

  const [tipoRecebimento, setTipoRecebimento] = useState<TipoRecebimento>("ENTREGA");
  const [bairroSelecionadoId, setBairroSelecionadoId] = useState<string>("");
  const [clienteNome, setClienteNome] = useState("");
  const [endereco, setEndereco] = useState("");
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>("PIX");
  const [trocoPara, setTrocoPara] = useState("");
  const [observacao, setObservacao] = useState("");
  const [avisoForm, setAvisoForm] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const dados = await obterCardapioPublicoAction();
        if (!ativo) return;
        setCategorias(dados.categorias);
        setProdutos(dados.produtos);
        setTaxas(dados.taxas);
        if (dados.taxas.length > 0) setBairroSelecionadoId(dados.taxas[0].id);
      } catch {
        if (!ativo) return;
        setErro("Não foi possível carregar o cardápio agora. Tente novamente em instantes.");
      } finally {
        if (ativo) setCarregando(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const categoriasVisiveis = useMemo(() => {
    const idsComProduto = new Set(produtos.map((p) => p.categoriaId));
    return categorias.filter((c) => idsComProduto.has(c.id));
  }, [categorias, produtos]);

  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return produtos.filter((p) => {
      if (categoriaAtiva !== null && p.categoriaId !== categoriaAtiva) return false;
      if (termo && !p.nome.toLocaleLowerCase("pt-BR").includes(termo)) return false;
      return true;
    });
  }, [produtos, categoriaAtiva, busca]);

  const secoes = useMemo(() => {
    const mapa = new Map<number, ProdutoCardapio[]>();
    for (const p of produtosFiltrados) {
      const lista = mapa.get(p.categoriaId) ?? [];
      lista.push(p);
      mapa.set(p.categoriaId, lista);
    }
    return categoriasVisiveis
      .map((categoria) => ({
        categoria,
        itens: mapa.get(categoria.id) ?? [],
      }))
      .filter((s) => s.itens.length > 0);
  }, [categoriasVisiveis, produtosFiltrados]);

  const itensCarrinho = useMemo(() => {
    const mapaProdutos = new Map(produtos.map((p) => [p.id, p]));
    return Object.entries(carrinho)
      .filter(([, qtd]) => qtd > 0)
      .map(([id, qtd]) => {
        const produto = mapaProdutos.get(Number(id));
        if (!produto) return null;
        return {
          produto,
          quantidade: qtd,
          subtotalCentavos: produto.precoCentavos * qtd,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [carrinho, produtos]);

  const totalItensQtd = useMemo(
    () => itensCarrinho.reduce((acc, item) => acc + item.quantidade, 0),
    [itensCarrinho]
  );

  const subtotalCentavos = useMemo(
    () => itensCarrinho.reduce((acc, item) => acc + item.subtotalCentavos, 0),
    [itensCarrinho]
  );

  const taxaSelecionada = useMemo(
    () => taxas.find((t) => t.id === bairroSelecionadoId) ?? null,
    [taxas, bairroSelecionadoId]
  );

  const taxaEntregaCentavos =
    tipoRecebimento === "ENTREGA" && taxaSelecionada ? taxaSelecionada.valorCentavos : 0;

  const totalGeralCentavos = subtotalCentavos + taxaEntregaCentavos;

  function alterarQuantidade(produtoId: number, delta: number) {
    setCarrinho((prev) => {
      const atual = prev[produtoId] ?? 0;
      const proximo = Math.max(0, atual + delta);
      if (proximo === 0) {
        const copia = { ...prev };
        delete copia[produtoId];
        return copia;
      }
      return { ...prev, [produtoId]: proximo };
    });
  }

  function enviarWhatsApp() {
    setAvisoForm(null);
    if (itensCarrinho.length === 0) {
      setAvisoForm("Adicione pelo menos um item ao pedido.");
      return;
    }
    if (!clienteNome.trim()) {
      setAvisoForm("Informe seu nome para enviar o pedido.");
      return;
    }
    if (tipoRecebimento === "ENTREGA" && !endereco.trim()) {
      setAvisoForm("Informe o endereço de entrega.");
      return;
    }

    const linhasItens = itensCarrinho.map(
      (i) => `• ${i.quantidade}x ${i.produto.nome} (${formatarReais(i.subtotalCentavos)})`
    );

    const rotuloPagamento =
      formaPagamento === "PIX" ? "Pix" : formaPagamento === "DINHEIRO" ? "Dinheiro" : "Cartão";

    const partes = [
      "Olá! Gostaria de fazer um pedido no *Restaurante do Chef*:",
      "",
      ...linhasItens,
      "",
      `*Subtotal:* ${formatarReais(subtotalCentavos)}`,
    ];

    if (tipoRecebimento === "ENTREGA") {
      if (taxaSelecionada) {
        partes.push(
          `*Entrega (${taxaSelecionada.bairro}):* ${formatarReais(taxaSelecionada.valorCentavos)}`
        );
      } else {
        partes.push("*Entrega:* a confirmar taxa");
      }
    } else {
      partes.push("*Recebimento:* Retirada no balc?o");
    }

    partes.push(`*Total:* ${formatarReais(totalGeralCentavos)}`);
    partes.push("");
    partes.push(`*Nome:* ${clienteNome.trim()}`);
    if (tipoRecebimento === "ENTREGA") {
      partes.push(`*Endereço:* ${endereco.trim()}`);
      if (taxaSelecionada) partes.push(`*Bairro:* ${taxaSelecionada.bairro}`);
    }
    partes.push(`*Pagamento:* ${rotuloPagamento}`);
    if (formaPagamento === "DINHEIRO" && trocoPara.trim()) {
      partes.push(`*Troco para:* R$ ${trocoPara.trim()}`);
    }
    if (observacao.trim()) {
      partes.push(`*Obs.:* ${observacao.trim()}`);
    }

    const url = `https://wa.me/${WHATSAPP_RESTAURANTE}?text=${encodeURIComponent(
      partes.join("\n")
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="min-h-screen bg-[#f8f5ef] text-[#1f1a14]">
      <div role="banner" style={{ backgroundColor: "#161310", color: "#fbf7ef" }} className="border-b border-[#e5d8bd]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-5">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full">
              <img src="/logo-chef-login.jpg" alt="Restaurante do Chef" className="h-full w-full scale-125 object-cover" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Restaurante do Chef</h1>
              <p className="text-xs text-[#d6c9b2]">Cardápio digital · Pedido direto no WhatsApp</p>
            </div>
          </div>

          <a
            href={`https://wa.me/${WHATSAPP_RESTAURANTE}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ backgroundColor: "#25D366", color: "#0b2e13" }}
            className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold shadow-md transition hover:brightness-95"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .15 5.34.15 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.88 9.88 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.45-4.44 9.89-9.89 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z" />
            </svg>
            <span>WhatsApp</span>
          </a>
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-4 pb-28 pt-5">
        <div className="relative mb-4">
          <Search
            size={18}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a7c67]"
          />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            style={{ paddingLeft: "2.75rem" }}
            placeholder="Buscar prato, suco, refrigerante ou picolé..."
            className="w-full rounded-2xl border border-[#e3d6bc] bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#8c6b2f]"
          />
        </div>

        {categoriasVisiveis.length > 0 && (
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoriaAtiva(null)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                categoriaAtiva === null
                  ? "bg-[#7a5b24] text-white"
                  : "border border-[#e3d6bc] bg-white text-[#4f4334] hover:border-[#b59045]"
              }`}
            >
              Todos
            </button>
            {categoriasVisiveis.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoriaAtiva(cat.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  categoriaAtiva === cat.id
                    ? "bg-[#7a5b24] text-white"
                    : "border border-[#e3d6bc] bg-white text-[#4f4334] hover:border-[#b59045]"
                }`}
              >
                {cat.nome}
              </button>
            ))}
          </div>
        )}

        {carregando ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#e5d8bd] bg-white py-16 text-sm text-[#6b5d4a]">
            <Loader2 size={26} className="animate-spin text-[#8c6b2f]" />
            Carregando cardápio...
          </div>
        ) : erro ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {erro}
          </div>
        ) : secoes.length === 0 ? (
          <div className="rounded-2xl border border-[#e5d8bd] bg-white p-8 text-center text-sm text-[#6b5d4a]">
            Nenhum item encontrado para essa busca.
          </div>
        ) : (
          <div className="space-y-7">
            {secoes.map(({ categoria, itens }) => (
              <section key={categoria.id}>
                <h2 className="mb-3 flex items-center justify-between text-base font-bold text-[#2b2319]">
                  <span>{categoria.nome}</span>
                  <span className="text-xs font-medium text-[#8a7c67]">
                    {itens.length} {itens.length === 1 ? "item" : "itens"}
                  </span>
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {itens.map((produto) => {
                    const qtd = carrinho[produto.id] ?? 0;
                    return (
                      <article
                        key={produto.id}
                        className="flex items-center gap-3 rounded-2xl border border-[#e7dac1] bg-white p-3 shadow-sm"
                      >
                        <FotoProduto url={produto.imagemUrl} nome={produto.nome} />
                        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                          <div>
                            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#1f1a14]">
                              {produto.nome}
                            </h3>
                            <p className="mt-1 text-sm font-bold text-[#7a5b24]">
                              {formatarReais(produto.precoCentavos)}
                            </p>
                          </div>
                          <div className="flex items-center justify-end">
                            {qtd === 0 ? (
                              <button
                                type="button"
                                onClick={() => alterarQuantidade(produto.id, 1)}
                                className="inline-flex items-center gap-1 rounded-xl bg-[#7a5b24] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#63481c]"
                              >
                                <Plus size={14} />
                                Adicionar
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-2 rounded-xl border border-[#d9c7a3] bg-[#faf5ea] px-1.5 py-1">
                                <button
                                  type="button"
                                  onClick={() => alterarQuantidade(produto.id, -1)}
                                  className="grid h-6 w-6 place-items-center rounded-lg bg-white text-[#5c451c] shadow-sm hover:bg-[#f2e8d2]"
                                  aria-label={`Remover 1 ${produto.nome}`}
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="min-w-[1.25rem] text-center text-xs font-bold">
                                  {qtd}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => alterarQuantidade(produto.id, 1)}
                                  className="grid h-6 w-6 place-items-center rounded-lg bg-[#7a5b24] text-white hover:bg-[#63481c]"
                                  aria-label={`Adicionar mais 1 ${produto.nome}`}
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        {taxas.length > 0 && (
          <section className="mt-10 rounded-2xl border border-[#e5d8bd] bg-white p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#2b2319]">
              <Motorbike size={17} className="text-[#7a5b24]" />
              Taxas de entrega por bairro
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {taxas.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[#efe5d0] bg-[#fcfaf5] px-3 py-2 text-sm"
                >
                  <span className="flex items-center gap-1.5 text-[#3e3326]">
                    <MapPin size={14} className="text-[#8c6b2f]" />
                    {t.bairro}
                  </span>
                  <span className="font-semibold text-[#7a5b24]">
                    {formatarReais(t.valorCentavos)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {totalItensQtd > 0 && !sacolaAberta && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e0d1b4] bg-white/95 p-3 backdrop-blur">
          <div className="mx-auto max-w-4xl">
            <button
              type="button"
              onClick={() => setSacolaAberta(true)}
              className="flex w-full items-center justify-between rounded-2xl bg-[#7a5b24] px-4 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#63481c]"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag size={18} />
                Ver pedido ({totalItensQtd} {totalItensQtd === 1 ? "item" : "itens"})
              </span>
              <span>{formatarReais(totalGeralCentavos)}</span>
            </button>
          </div>
        </div>
      )}

      {sacolaAberta && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[#f8f5ef] shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#e5d8bd] bg-white px-5 py-4">
              <h2 className="text-base font-bold text-[#1f1a14]">Seu pedido</h2>
              <button
                type="button"
                onClick={() => setSacolaAberta(false)}
                className="grid h-8 w-8 place-items-center rounded-full text-[#5f513f] hover:bg-[#f2eadb]"
                aria-label="Fechar pedido"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="space-y-2">
                {itensCarrinho.map(({ produto, quantidade, subtotalCentavos: sub }) => (
                  <div
                    key={produto.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#e7dac1] bg-white px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{produto.nome}</p>
                      <p className="text-xs font-medium text-[#7a5b24]">{formatarReais(sub)}</p>
                    </div>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => alterarQuantidade(produto.id, -1)}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-[#dfd1b7] bg-[#faf5ea]"
                        aria-label={`Diminuir ${produto.nome}`}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="min-w-[1.2rem] text-center text-xs font-bold">
                        {quantidade}
                      </span>
                      <button
                        type="button"
                        onClick={() => alterarQuantidade(produto.id, 1)}
                        className="grid h-7 w-7 place-items-center rounded-lg bg-[#7a5b24] text-white"
                        aria-label={`Aumentar ${produto.nome}`}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b5d4a]">
                  Como quer receber?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoRecebimento("ENTREGA")}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      tipoRecebimento === "ENTREGA"
                        ? "border-[#7a5b24] bg-[#7a5b24] text-white"
                        : "border-[#dfd1b7] bg-white text-[#4f4334]"
                    }`}
                  >
                    <Motorbike size={16} />
                    Entrega
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoRecebimento("RETIRADA")}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      tipoRecebimento === "RETIRADA"
                        ? "border-[#7a5b24] bg-[#7a5b24] text-white"
                        : "border-[#dfd1b7] bg-white text-[#4f4334]"
                    }`}
                  >
                    <Store size={16} />
                    Retirada
                  </button>
                </div>
              </div>

              {tipoRecebimento === "ENTREGA" && taxas.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b5d4a]">
                    Bairro
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {taxas.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBairroSelecionadoId(t.id)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          bairroSelecionadoId === t.id
                            ? "border-[#7a5b24] bg-[#7a5b24] text-white"
                            : "border-[#dfd1b7] bg-white text-[#4f4334]"
                        }`}
                      >
                        {t.bairro} ({formatarReais(t.valorCentavos)})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <input
                  type="text"
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Seu nome *"
                  className="w-full rounded-xl border border-[#e3d6bc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#8c6b2f]"
                />
                {tipoRecebimento === "ENTREGA" && (
                  <input
                    type="text"
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    placeholder="Endereço (rua, n?mero, apto/refer?ncia) *"
                    className="w-full rounded-xl border border-[#e3d6bc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#8c6b2f]"
                  />
                )}
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b5d4a]">
                  Pagamento
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["PIX", "Pix"],
                      ["DINHEIRO", "Dinheiro"],
                      ["CARTAO", "Cartão"],
                    ] as const
                  ).map(([valor, rotulo]) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setFormaPagamento(valor)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition ${
                        formaPagamento === valor
                          ? "border-[#7a5b24] bg-[#7a5b24] text-white"
                          : "border-[#dfd1b7] bg-white text-[#4f4334]"
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
                {formaPagamento === "DINHEIRO" && (
                  <input
                    type="text"
                    value={trocoPara}
                    onChange={(e) => setTrocoPara(e.target.value)}
                    placeholder="Troco para quanto? (ex.: 50,00)"
                    className="mt-2 w-full rounded-xl border border-[#e3d6bc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#8c6b2f]"
                  />
                )}
              </div>

              <input
                type="text"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Observação (opcional)"
                className="w-full rounded-xl border border-[#e3d6bc] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#8c6b2f]"
              />

              {avisoForm && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {avisoForm}
                </div>
              )}

              <div className="space-y-1 rounded-xl border border-[#e5d8bd] bg-white px-4 py-3 text-sm">
                <div className="flex justify-between text-[#5c4f3e]">
                  <span>Subtotal</span>
                  <span>{formatarReais(subtotalCentavos)}</span>
                </div>
                {tipoRecebimento === "ENTREGA" && (
                  <div className="flex justify-between text-[#5c4f3e]">
                    <span>Taxa de entrega</span>
                    <span>
                      {taxaSelecionada ? formatarReais(taxaEntregaCentavos) : "A confirmar"}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#efe5d0] pt-1.5 font-bold text-[#1f1a14]">
                  <span>Total</span>
                  <span>{formatarReais(totalGeralCentavos)}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-[#e5d8bd] bg-white p-4">
              <button
                type="button"
                onClick={enviarWhatsApp}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1f7a3f] px-4 py-3.5 text-sm font-bold text-white shadow transition hover:bg-[#186333]"
              >
                <MessageCircle size={18} />
                Enviar pedido no WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
