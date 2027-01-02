"use client";
import { useCallback, useEffect, useState } from "react";
import { Motorbike, Printer, Plus, Trash2, CheckCircle2, Clock, XCircle } from "lucide-react";
import {
  atualizarStatusEntregaAction,
  confirmarDinheiroRecebidoAction,
  atualizarKmEntregaAction,
  carregarPainelEntregasAction,
  criarEntregaAction,
  removerTaxaBairroAction,
  salvarTaxaBairroAction,
  type FormaPagamentoEntrega,
  type StatusEntrega,
} from "@/actions/entregas";
import { CalculadoraFinanceira } from "@/domain/services/CalculadoraFinanceira";
import { PainelMotoboys } from "@/presentation/components/entregas/PainelMotoboys";

type PainelEntregas = Awaited<ReturnType<typeof carregarPainelEntregasAction>>;

function rotuloStatus(status: StatusEntrega) {
  if (status === "PREPARANDO") return "Preparando";
  if (status === "SAIU_ENTREGA") return "Saiu p/ entrega";
  if (status === "ENTREGUE") return "Entregue";
  return "Cancelada";
}

function corStatus(status: StatusEntrega) {
  if (status === "PREPARANDO") return "bg-amber-50 text-amber-800 border-amber-200";
  if (status === "SAIU_ENTREGA") return "bg-blue-50 text-blue-800 border-blue-200";
  if (status === "ENTREGUE") return "bg-emerald-50 text-emerald-800 border-emerald-200";
  return "bg-red-50 text-red-700 border-red-200";
}

function formatarCentavosInput(centavos: number) {

  return (centavos / 100).toFixed(2).replace(".", ",");
}

const ORIGEM_RESTAURANTE = "Av. Pres. Nilo Peçanha, 692 - Bessa, João Pessoa - PB, 58035-200";

export default function EntregasPage() {
  const [painel, setPainel] = useState<PainelEntregas | null>(null);
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [idsRota, setIdsRota] = useState<string[]>([]);
  const [precoGasolinaTexto, setPrecoGasolinaTexto] = useState("6,19");
  const [kmRascunho, setKmRascunho] = useState<Record<string, string>>({});

  // Form nova entrega
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [bairro, setBairro] = useState("");
  const [descricaoPedido, setDescricaoPedido] = useState("");
  const [valorItensTexto, setValorItensTexto] = useState("");
  const [taxaEntregaTexto, setTaxaEntregaTexto] = useState("5,00");
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamentoEntrega>("PIX");
  const [trocoParaTexto, setTrocoParaTexto] = useState("");
  const [nomeEntregador, setNomeEntregador] = useState("");
  const [observacao, setObservacao] = useState("");
  const [confirmarCancelamentoId, setConfirmarCancelamentoId] = useState<string | null>(null);
  const [paradasExtras, setParadasExtras] = useState<Array<{
    chave: string;
    clienteNome: string;
    clienteTelefone: string;
    endereco: string;
    bairro: string;
    descricaoPedido: string;
    valorItensTexto: string;
    taxaEntregaTexto: string;
    formaPagamento: FormaPagamentoEntrega;
    trocoParaTexto: string;
    observacao: string;
  }>>([]);

  // Form taxa por bairro
  const [novoBairro, setNovoBairro] = useState("");
  const [novoValorTaxa, setNovoValorTaxa] = useState("");

  const carregar = useCallback(async () => {
    try {
      setPainel(await carregarPainelEntregasAction());
    } catch {
      setAviso("Acesso exclusivo de Caixa ou Gerente. Faça login para continuar.");
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function registrarEntrega(evento: React.FormEvent) {
    evento.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setAviso("");
    try {
      const todas = [
        {
          clienteNome,
          clienteTelefone,
          endereco,
          bairro,
          descricaoPedido,
          valorItensTexto,
          taxaEntregaTexto,
          formaPagamento,
          trocoParaTexto,
          nomeEntregador,
          observacao,
        },
        ...paradasExtras.map((p) => ({
          clienteNome: p.clienteNome,
          clienteTelefone: p.clienteTelefone,
          endereco: p.endereco,
          bairro: p.bairro,
          descricaoPedido: p.descricaoPedido,
          valorItensTexto: p.valorItensTexto,
          taxaEntregaTexto: p.taxaEntregaTexto,
          formaPagamento: p.formaPagamento,
          trocoParaTexto: p.trocoParaTexto,
          nomeEntregador,
          observacao: p.observacao,
        })),
      ];

      let salvas = 0;
      for (let i = 0; i < todas.length; i++) {
        const resultado = await criarEntregaAction(todas[i]);
        if (!resultado.sucesso) {
          setAviso(`Entrega ${i + 1}: ${resultado.erro}`);
          if (salvas > 0) await carregar();
          return;
        }
        salvas += 1;
      }

      setClienteNome("");
      setClienteTelefone("");
      setEndereco("");
      setDescricaoPedido("");
      setValorItensTexto("");
      setTrocoParaTexto("");
      setObservacao("");
      setParadasExtras([]);
      setAviso(
        salvas === 1
          ? "Entrega registrada com sucesso."
          : `${salvas} entregas registradas na mesma saída!`
      );
      await carregar();
    } catch {
      setAviso("Não foi possível registrar a entrega.");
    } finally {
      setSalvando(false);
    }
  }

  function adicionarParadaExtra() {
    setParadasExtras((atual) => [
      ...atual,
      {
        chave: `${Date.now()}-${atual.length}`,
        clienteNome: "",
        clienteTelefone: "",
        endereco: "",
        bairro: "",
        descricaoPedido: "",
        valorItensTexto: "",
        taxaEntregaTexto: "5,00",
        formaPagamento: "PIX",
        trocoParaTexto: "",
        observacao: "",
      },
    ]);
  }

  function atualizarParadaExtra(chave: string, campo: string, valor: string) {
    setParadasExtras((atual) =>
      atual.map((p) => (p.chave === chave ? { ...p, [campo]: valor } : p))
    );
  }

  function removerParadaExtra(chave: string) {
    setParadasExtras((atual) => atual.filter((p) => p.chave !== chave));
  }

  function abrirPreviaRotaFormulario() {
    const destinos = [
      { endereco, bairro },
      ...paradasExtras.map((p) => ({ endereco: p.endereco, bairro: p.bairro })),
    ].filter((d) => d.endereco.trim() && d.bairro.trim());
    if (destinos.length === 0) {
      setAviso("Preencha endereço e bairro da primeira entrega para gerar a rota.");
      return;
    }
    const origem = encodeURIComponent(ORIGEM_RESTAURANTE);
    const paradas = destinos
      .map((d) => encodeURIComponent(`${d.endereco}, ${d.bairro}, João Pessoa - PB`))
      .join("|");
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origem}&destination=${origem}&waypoints=${paradas}&travelmode=two_wheeler`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function enviarRotaWhatsAppFormulario() {
    const todas = [
      {
        clienteNome,
        endereco,
        bairro,
        descricaoPedido,
        valorItensTexto,
        taxaEntregaTexto,
        formaPagamento,
        trocoParaTexto,
      },
      ...paradasExtras.map((p) => ({
        clienteNome: p.clienteNome,
        endereco: p.endereco,
        bairro: p.bairro,
        descricaoPedido: p.descricaoPedido,
        valorItensTexto: p.valorItensTexto,
        taxaEntregaTexto: p.taxaEntregaTexto,
        formaPagamento: p.formaPagamento,
        trocoParaTexto: p.trocoParaTexto,
      })),
    ].filter((d) => d.endereco.trim() && d.bairro.trim());

    if (todas.length === 0) {
      setAviso("Preencha endereço e bairro da primeira entrega para enviar no WhatsApp.");
      return;
    }

    const origem = encodeURIComponent(ORIGEM_RESTAURANTE);
    const paradas = todas
      .map((d) => encodeURIComponent(`${d.endereco}, ${d.bairro}, João Pessoa - PB`))
      .join("|");
    const urlMaps = `https://www.google.com/maps/dir/?api=1&origin=${origem}&destination=${origem}&waypoints=${paradas}&travelmode=two_wheeler`;

    const linhas = todas.map((d, i) => {
      const pgto =
        d.formaPagamento === "DINHEIRO"
          ? `DINHEIRO${d.trocoParaTexto.trim() ? ` (troco p/ R$ ${d.trocoParaTexto.trim()})` : ""}`
          : d.formaPagamento;
      const cliente = d.clienteNome.trim() || `Cliente ${i + 1}`;
      const valor = CalculadoraFinanceira.converterTextoParaCentavos(d.valorItensTexto || "0");
      const taxa = CalculadoraFinanceira.converterTextoParaCentavos(d.taxaEntregaTexto || "0");
      const total = valor + taxa;
      const totalTexto = total > 0 ? ` | ${CalculadoraFinanceira.formatarMoedaBRL(total)}` : "";
      return `${i + 1}. *${cliente}* — ${d.endereco} (${d.bairro})${totalTexto} - ${pgto}`;
    });

    const texto = [
      "*Rota de Entregas — Restaurante do Chef*",
      ...(nomeEntregador.trim() ? [`*Motoboy:* ${nomeEntregador.trim()}`] : []),
      "",
      ...linhas,
      "",
      "*Abrir rota completa no Google Maps (ida e volta):*",
      urlMaps,
    ].join("\n");

    const motoboy = (painel?.motoboys ?? []).find(
      (m) => m.nome.trim().toLowerCase() === nomeEntregador.trim().toLowerCase()
    );
    const digitos = (motoboy?.telefone ?? "").replace(/\D/g, "");
    const numeroWa = digitos.length >= 10 && digitos.length <= 11 ? `55${digitos}` : digitos;
    const urlWa = numeroWa
      ? `https://wa.me/${numeroWa}?text=${encodeURIComponent(texto)}`
      : `https://wa.me/?text=${encodeURIComponent(texto)}`;

    window.open(urlWa, "_blank", "noopener,noreferrer");
  }

  async function mudarStatus(id: string, status: StatusEntrega, entregador?: string) {
    setSalvando(true);
    try {
      const resultado = await atualizarStatusEntregaAction({ id, status, nomeEntregador: entregador });
      if (!resultado.sucesso) setAviso(resultado.erro);
      await carregar();
    } catch {
      setAviso("Não foi possível atualizar o status.");
    } finally {
      setSalvando(false);
    }
  }

  function alternarEntregaNaRota(id: string) {
    setIdsRota((atual) =>
      atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]
    );
  }

  function gerarUrlRotaMaps(selecionadas: PainelEntregas["entregas"]) {
    const origem = encodeURIComponent(ORIGEM_RESTAURANTE);
    const paradas = selecionadas
      .map((e) => encodeURIComponent(`${e.endereco}, ${e.bairro}, João Pessoa - PB`))
      .join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${origem}&destination=${origem}&waypoints=${paradas}&travelmode=two_wheeler`;
  }

  function abrirRotaNoMaps() {
    if (!painel) return;
    const selecionadas = painel.entregas.filter((e) => idsRota.includes(e.id));
    if (selecionadas.length === 0) return;
    window.open(gerarUrlRotaMaps(selecionadas), "_blank", "noopener,noreferrer");
  }

  function enviarRotaWhatsApp() {
    if (!painel) return;
    const selecionadas = painel.entregas.filter((e) => idsRota.includes(e.id));
    if (selecionadas.length === 0) return;
    const urlMaps = gerarUrlRotaMaps(selecionadas);
    const linhas = selecionadas.map((e, i) => {
      const pgto =
        e.formaPagamento === "DINHEIRO"
          ? `DINHEIRO${e.trocoParaCentavos ? ` (troco p/ ${CalculadoraFinanceira.formatarMoedaBRL(e.trocoParaCentavos)})` : ""}`
          : e.formaPagamento;
      return `${i + 1}. *${e.clienteNome}* — ${e.endereco} (${e.bairro}) | ${CalculadoraFinanceira.formatarMoedaBRL(e.valorTotalCentavos)} - ${pgto}`;
    });
    const texto = [
      "*Rota de Entregas — Restaurante do Chef*",
      "",
      ...linhas,
      "",
      "*Abrir rota completa no Google Maps (ida e volta):*",
      urlMaps,
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener,noreferrer");
  }

  async function salvarKmEntrega(id: string) {
    const kmTexto = kmRascunho[id] ?? "";
    if (!kmTexto.trim()) return;
    setSalvando(true);
    setAviso("");
    try {
      const r = await atualizarKmEntregaAction({
        id,
        kmRodadosTexto: kmTexto,
        precoGasolinaTexto,
      });
      if (!r.sucesso) setAviso(r.erro || "Não foi possível salvar a quilometragem.");
      await carregar();
    } catch {
      setAviso("Erro ao salvar a quilometragem.");
    } finally {
      setSalvando(false);
    }
  }

  async function alternarDinheiroRecebido(id: string, recebido: boolean) {
    setSalvando(true);
    setAviso('');
    try {
      const resultado = await confirmarDinheiroRecebidoAction({ id, recebido });
      if (!resultado.sucesso) setAviso(resultado.erro);
      await carregar();
    } catch {
      setAviso("N?o foi poss?vel atualizar o recebimento em dinheiro.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <style>{`
        @media print {
          .nao-imprimir { display: none !important; }
          .barra-lateral { display: none !important; }
          .area-impressao { display: block !important; box-shadow: none !important; border: 1px solid #ccc !important; }
        }
      `}</style>

      <header className="nao-imprimir flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f3ead4] text-[#7c5c1e]">
            <Motorbike size={22} />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-[#1f1c17]">Entregas próprias</h1>
            <p className="text-sm text-[#6a604e]">
              Separado do caixa do Bessa · Taxas configuráveis por bairro e acerto por motoboy.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#d6c6a5] bg-white px-4 py-2 text-sm font-bold text-[#5a451c] hover:bg-[#faf4e8] cursor-pointer"
        >
          <Printer size={16} />
          Imprimir acerto
        </button>
      </header>

      {aviso && (
        <p role="status" className="nao-imprimir rounded-xl border border-[#e3d2ab] bg-[#fdf6e3] px-4 py-2.5 text-sm font-medium text-[#4a3812]">
          {aviso}
        </p>
      )}

      {painel && (
        <section className="nao-imprimir grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
            <p className="text-xs font-semibold uppercase text-[#6a604e]">Entregas hoje</p>
            <p className="mt-1 text-2xl font-extrabold text-[#1f1c17]">{painel.resumo.totalEntregasAtivas}</p>
          </div>
          <div className="rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
            <p className="text-xs font-semibold uppercase text-[#6a604e]">Concluídas</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700">{painel.resumo.totalEntregues}</p>
          </div>
          <div className="rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
            <p className="text-xs font-semibold uppercase text-[#6a604e]">Total pedidos</p>
            <p className="mt-1 text-2xl font-extrabold text-[#1f1c17]">
              {CalculadoraFinanceira.formatarMoedaBRL(painel.resumo.totalPedidosCentavos)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
            <p className="text-xs font-semibold uppercase text-[#6a604e]">Total taxas</p>
            <p className="mt-1 text-2xl font-extrabold text-[#7c5c1e]">
              {CalculadoraFinanceira.formatarMoedaBRL(painel.resumo.totalTaxasCentavos)}
            </p>
          </div>
        </section>
      )}

      <div className="nao-imprimir grid gap-5 lg:grid-cols-3">
        <form onSubmit={registrarEntrega} className="space-y-3 rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4 lg:col-span-2">
          <h2 className="text-base font-bold text-[#1f1c17]">Nova entrega</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-[#4d4435]">
              Cliente *
              <input required value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            </label>
            <label className="text-xs font-bold text-[#4d4435]">
              Telefone / WhatsApp
              <input value={clienteTelefone} onChange={(e) => setClienteTelefone(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-[#4d4435]">
              Endereço *
              <input required value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número, apto/ref." className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            </label>
            <label className="text-xs font-bold text-[#4d4435]">
              Bairro *
              <input required value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Ex.: Bessa" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            </label>
          </div>

          {painel && painel.taxas.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bairros cadastrados">
              {painel.taxas.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => {
                    setBairro(t.bairro);
                    setTaxaEntregaTexto(formatarCentavosInput(t.valorCentavos));
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                    bairro.toLowerCase() === t.bairro.toLowerCase()
                      ? "border-[#7c5c1e] bg-[#7c5c1e] text-white"
                      : "border-[#e0d5bd] bg-white text-[#4a3e2b] hover:bg-[#f6efe0]"
                  }`}
                >
                  {t.bairro} · {CalculadoraFinanceira.formatarMoedaBRL(t.valorCentavos)}
                </button>
              ))}
            </div>
          )}

          <label className="block text-xs font-bold text-[#4d4435]">
            Itens do pedido *
            <input required value={descricaoPedido} onChange={(e) => setDescricaoPedido(e.target.value)} placeholder="Ex.: 2x Quentinha, 1x Coca-Cola 1L" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-bold text-[#4d4435]">
              Valor dos itens (R$) *
              <input required value={valorItensTexto} onChange={(e) => setValorItensTexto(e.target.value)} placeholder="46,00" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            </label>
            <label className="text-xs font-bold text-[#4d4435]">
              Taxa de entrega (R$) *
              <input required value={taxaEntregaTexto} onChange={(e) => setTaxaEntregaTexto(e.target.value)} placeholder="5,00" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            </label>
            <label className="text-xs font-bold text-[#4d4435]">
              Entregador / Motoboy
              <input list="lista-entregadores" value={nomeEntregador} onChange={(e) => setNomeEntregador(e.target.value)} placeholder="Nome do motoboy" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
              <datalist id="lista-entregadores">
                {(painel?.entregadoresSugeridos ?? []).map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              {(painel?.motoboys ?? []).length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(painel?.motoboys ?? []).map((m) => {
                    const ativo = nomeEntregador.trim().toLowerCase() === m.nome.trim().toLowerCase();
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setNomeEntregador(m.nome)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          ativo
                            ? "border-[#7c5c1e] bg-[#7c5c1e] text-white"
                            : "border-[#dfd5c0] bg-[#faf6ed] text-[#4d4435] hover:border-[#7c5c1e]"
                        }`}
                      >
                        {m.nome}{m.motoModelo ? ` · ${m.motoModelo}` : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["PIX", "DINHEIRO", "CARTAO"] as const).map((fp) => (
              <button
                type="button"
                key={fp}
                onClick={() => setFormaPagamento(fp)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  formaPagamento === fp
                    ? "border-[#7c5c1e] bg-[#7c5c1e] text-white"
                    : "border-[#e0d5bd] bg-white text-[#4a3e2b]"
                }`}
              >
                {fp === "PIX" ? "Pix" : fp === "DINHEIRO" ? "Dinheiro" : "Cartão"}
              </button>
            ))}
            {formaPagamento === "DINHEIRO" && (
              <input
                value={trocoParaTexto}
                onChange={(e) => setTrocoParaTexto(e.target.value)}
                placeholder="Troco para R$"
                className="w-36 rounded-lg border border-[#dfd5c0] bg-white px-3 py-1.5 text-xs"
              />
            )}
            <input
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Observação (opcional)"
              className="flex-1 rounded-lg border border-[#dfd5c0] bg-white px-3 py-1.5 text-xs"
            />
          </div>

          {paradasExtras.map((p, idx) => (
            <div key={p.chave} className="space-y-3 rounded-xl border border-[#dfd5c0] bg-[#faf6ed] p-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1f1c17]">Entrega {idx + 2} (mesma saída)</h3>
                <button
                  type="button"
                  onClick={() => removerParadaExtra(p.chave)}
                  className="text-xs font-bold text-red-700 hover:underline cursor-pointer"
                >
                  Remover
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-[#4d4435]">
                  Cliente *
                  <input required value={p.clienteNome} onChange={(e) => atualizarParadaExtra(p.chave, "clienteNome", e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
                </label>
                <label className="text-xs font-bold text-[#4d4435]">
                  Telefone / WhatsApp
                  <input value={p.clienteTelefone} onChange={(e) => atualizarParadaExtra(p.chave, "clienteTelefone", e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-[#4d4435]">
                  Endereço *
                  <input required value={p.endereco} onChange={(e) => atualizarParadaExtra(p.chave, "endereco", e.target.value)} placeholder="Rua, número, apto/ref." className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
                </label>
                <label className="text-xs font-bold text-[#4d4435]">
                  Bairro *
                  <input required value={p.bairro} onChange={(e) => atualizarParadaExtra(p.chave, "bairro", e.target.value)} placeholder="Ex.: Manaíra" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
                </label>
              </div>
              {painel && painel.taxas.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {painel.taxas.map((taxa) => (
                    <button
                      type="button"
                      key={taxa.id}
                      onClick={() => {
                        atualizarParadaExtra(p.chave, "bairro", taxa.bairro);
                        atualizarParadaExtra(p.chave, "taxaEntregaTexto", formatarCentavosInput(taxa.valorCentavos));
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                        p.bairro.toLowerCase() === taxa.bairro.toLowerCase()
                          ? "border-[#7c5c1e] bg-[#7c5c1e] text-white"
                          : "border-[#e0d5bd] bg-white text-[#4a3e2b] hover:bg-[#f6efe0]"
                      }`}
                    >
                      {taxa.bairro} · {CalculadoraFinanceira.formatarMoedaBRL(taxa.valorCentavos)}
                    </button>
                  ))}
                </div>
              )}
              <label className="block text-xs font-bold text-[#4d4435]">
                Itens do pedido *
                <input required value={p.descricaoPedido} onChange={(e) => atualizarParadaExtra(p.chave, "descricaoPedido", e.target.value)} placeholder="Ex.: 1x Quentinha, 1x Suco 300ml" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-[#4d4435]">
                  Valor dos itens (R$) *
                  <input required value={p.valorItensTexto} onChange={(e) => atualizarParadaExtra(p.chave, "valorItensTexto", e.target.value)} placeholder="32,00" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
                </label>
                <label className="text-xs font-bold text-[#4d4435]">
                  Taxa de entrega (R$) *
                  <input required value={p.taxaEntregaTexto} onChange={(e) => atualizarParadaExtra(p.chave, "taxaEntregaTexto", e.target.value)} placeholder="5,00" className="mt-1 w-full rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(["PIX", "DINHEIRO", "CARTAO"] as const).map((fp) => (
                  <button
                    type="button"
                    key={fp}
                    onClick={() => atualizarParadaExtra(p.chave, "formaPagamento", fp)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      p.formaPagamento === fp
                        ? "border-[#7c5c1e] bg-[#7c5c1e] text-white"
                        : "border-[#e0d5bd] bg-white text-[#4a3e2b]"
                    }`}
                  >
                    {fp === "PIX" ? "Pix" : fp === "DINHEIRO" ? "Dinheiro" : "Cartão"}
                  </button>
                ))}
                {p.formaPagamento === "DINHEIRO" && (
                  <input
                    value={p.trocoParaTexto}
                    onChange={(e) => atualizarParadaExtra(p.chave, "trocoParaTexto", e.target.value)}
                    placeholder="Troco para R$"
                    className="w-36 rounded-lg border border-[#dfd5c0] bg-white px-3 py-1.5 text-xs"
                  />
                )}
                <input
                  value={p.observacao}
                  onChange={(e) => atualizarParadaExtra(p.chave, "observacao", e.target.value)}
                  placeholder="Observação (opcional)"
                  className="flex-1 rounded-lg border border-[#dfd5c0] bg-white px-3 py-1.5 text-xs"
                />
              </div>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#7c5c1e] px-4 text-sm font-bold text-white hover:bg-[#674b17] disabled:opacity-50 cursor-pointer"
            >
              <Plus size={16} />
              {salvando
                ? "Salvando…"
                : paradasExtras.length === 0
                ? "Registrar entrega"
                : `Registrar ${paradasExtras.length + 1} entregas`}
            </button>
            <button
              type="button"
              onClick={adicionarParadaExtra}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#7c5c1e] bg-white px-4 text-sm font-bold text-[#7c5c1e] hover:bg-[#faf6ed] cursor-pointer"
            >
              <Plus size={16} />
              Adicionar entrega
            </button>
            <button
              type="button"
              onClick={abrirPreviaRotaFormulario}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#2f6f44] bg-[#eef7f0] px-4 text-sm font-bold text-[#2f6f44] hover:bg-[#dfefe3] cursor-pointer"
            >
              Ver rota no Maps
            </button>
            <button
              type="button"
              onClick={enviarRotaWhatsAppFormulario}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-4 text-sm font-bold text-white hover:bg-[#1fb858] cursor-pointer"
            >
              Enviar p/ WhatsApp
            </button>
          </div>
        </form>

        <section className="space-y-3 rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
          <h2 className="text-base font-bold text-[#1f1c17]">Taxas por bairro</h2>
          <form
            className="grid gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (salvando) return;
              setSalvando(true);
              const res = await salvarTaxaBairroAction({ bairro: novoBairro, valorTexto: novoValorTaxa });
              if (res.sucesso) {
                setNovoBairro("");
                setNovoValorTaxa("");
                await carregar();
              } else {
                setAviso(res.erro);
              }
              setSalvando(false);
            }}
          >
            <input required value={novoBairro} onChange={(e) => setNovoBairro(e.target.value)} placeholder="Nome do bairro" className="rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <input required value={novoValorTaxa} onChange={(e) => setNovoValorTaxa(e.target.value)} placeholder="Taxa (ex.: 6,00)" className="flex-1 rounded-lg border border-[#dfd5c0] bg-white px-3 py-2 text-sm" />
              <button type="submit" disabled={salvando} className="rounded-lg bg-[#7c5c1e] px-3 py-2 text-xs font-bold text-white cursor-pointer">
                Salvar
              </button>
            </div>
          </form>

          <div className="space-y-1.5">
            {(painel?.taxas ?? []).map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border border-[#ece3d1] bg-white px-3 py-2 text-sm">
                <span className="font-medium text-[#2b2419]">
                  {t.bairro} · <strong className="text-[#7c5c1e]">{CalculadoraFinanceira.formatarMoedaBRL(t.valorCentavos)}</strong>
                </span>
                <button
                  type="button"
                  aria-label={`Remover taxa de ${t.bairro}`}
                  onClick={async () => {
                    const res = await removerTaxaBairroAction(t.id);
                    if (!res.sucesso) setAviso(res.erro);
                    await carregar();
                  }}
                  className="text-red-600 hover:text-red-800 cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {painel && (
        <>
        <PainelMotoboys
          motoboys={painel.motoboys}
          precoGasolinaTexto={precoGasolinaTexto}
          aoMudarPrecoGasolina={setPrecoGasolinaTexto}
          aoRecarregar={carregar}
          aoAviso={setAviso}
        />
        <section className="nao-imprimir space-y-2 rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1f1c17]">Entregas de hoje ({painel.entregas.length})</h2>
            {idsRota.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-800">
                  {idsRota.length} na rota
                </span>
                <button
                  type="button"
                  onClick={abrirRotaNoMaps}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer hover:bg-indigo-700"
                >
                  Abrir rota no Maps
                </button>
                <button
                  type="button"
                  onClick={enviarRotaWhatsApp}
                  style={{ backgroundColor: "#25D366", color: "#0b2e13" }}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold cursor-pointer hover:brightness-95"
                >
                  Enviar no WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setIdsRota([])}
                  className="rounded-lg border border-[#dfd5c0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#4d4435] cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            )}
          </div>
          {painel.entregas.length === 0 ? (
            <p className="text-sm text-[#6a604e]">Nenhuma entrega registrada hoje.</p>
          ) : (
            <div className="space-y-2">
              {painel.entregas.map((e) => (
                <article key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6decb] bg-white p-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-[#1f1c17]">{e.clienteNome}</strong>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${corStatus(e.status)}`}>
                        {rotuloStatus(e.status)}
                      </span>
                      {e.formaPagamento === "DINHEIRO" && e.status !== "CANCELADA" && (
                        e.dinheiroRecebido ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            Dinheiro recebido
                          </span>
                        ) : (
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            A receber do motoboy
                          </span>
                        )
                      )}
                      <span className="text-xs font-semibold text-[#7c5c1e]">
                        {e.bairro} · Taxa {CalculadoraFinanceira.formatarMoedaBRL(e.taxaEntregaCentavos)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4d4435]">{e.endereco}{e.clienteTelefone ? ` · ${e.clienteTelefone}` : ""}</p>
                    <p className="text-xs text-[#6a604e]">
                      {e.descricaoPedido} — <strong>{CalculadoraFinanceira.formatarMoedaBRL(e.valorTotalCentavos)}</strong> ({e.formaPagamento}
                      {e.trocoParaCentavos ? `, troco p/ ${CalculadoraFinanceira.formatarMoedaBRL(e.trocoParaCentavos)}` : ""})
                      {e.nomeEntregador ? ` · Motoboy: ${e.nomeEntregador}` : ""}{e.kmRodadosDecimos ? ` · ${(e.kmRodadosDecimos / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1 })} km` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {e.status !== "CANCELADA" && (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#dfd5c0] bg-[#faf6ed] px-1.5 py-1">
                        <input
                          value={kmRascunho[e.id] ?? (e.kmRodadosDecimos ? (e.kmRodadosDecimos / 10).toString().replace(".", ",") : "")}
                          onChange={(ev) => setKmRascunho((prev) => ({ ...prev, [e.id]: ev.target.value }))}
                          placeholder="km"
                          title="Km total ida e volta (do Google Maps)"
                          className="w-12 rounded border border-[#dfd5c0] bg-white px-1.5 py-0.5 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => salvarKmEntrega(e.id)}
                          className="rounded bg-[#7c5c1e] px-1.5 py-0.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          OK
                        </button>
                      </div>
                    )}
                    {e.status !== "ENTREGUE" && e.status !== "CANCELADA" && (
                      <button
                        type="button"
                        onClick={() => alternarEntregaNaRota(e.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                          idsRota.includes(e.id)
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                        }`}
                      >
                        {idsRota.includes(e.id) ? "✓ Na rota" : "+ Rota"}
                      </button>
                    )}
                    {e.formaPagamento === "DINHEIRO" && e.status !== "CANCELADA" && (
                      e.dinheiroRecebido ? (
                        <button
                          type="button"
                          onClick={() => alternarDinheiroRecebido(e.id, false)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 size={13} /> Recebido (desfazer)
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => alternarDinheiroRecebido(e.id, true)}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer hover:bg-amber-700"
                        >
                          <CheckCircle2 size={13} /> Recebi dinheiro
                        </button>
                      )
                    )}
                    {e.status === "PREPARANDO" && (
                      <button type="button" onClick={() => mudarStatus(e.id, "SAIU_ENTREGA")} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer">
                        <Clock size={13} /> Saiu
                      </button>
                    )}
                    {e.status !== "ENTREGUE" && e.status !== "CANCELADA" && (
                      <button type="button" onClick={() => mudarStatus(e.id, "ENTREGUE")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer">
                        <CheckCircle2 size={13} /> Entregue
                      </button>
                    )}
                    {e.status !== "CANCELADA" && e.status !== "ENTREGUE" && (
                      confirmarCancelamentoId === e.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmarCancelamentoId(null);
                              mudarStatus(e.id, "CANCELADA");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer hover:bg-red-700"
                          >
                            Confirmar?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmarCancelamentoId(null)}
                            className="inline-flex items-center rounded-lg border border-[#dfd5c0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#4d4435] cursor-pointer hover:bg-[#faf6ed]"
                          >
                            Voltar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmarCancelamentoId(e.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 cursor-pointer hover:bg-red-100"
                        >
                          <XCircle size={13} /> Cancelar
                        </button>
                      )
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
              </>
      )}

      {painel && (
        <section className="area-impressao rounded-2xl border border-[#e5dcc8] bg-[#fffdf8] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1f1c17]">Acerto de motoboys — {painel.dataReferencia}</h2>
              <p className="text-xs text-[#6a604e]">Considera apenas entregas concluídas (Entregue).</p>
            </div>
            <strong className="text-sm text-[#7c5c1e]">
              Total em taxas: {CalculadoraFinanceira.formatarMoedaBRL(
                painel.acertos.reduce((acc, a) => acc + a.totalTaxasCentavos, 0)
              )}
            </strong>
          </div>
          {painel.acertos.length === 0 ? (
            <p className="text-sm text-[#6a604e]">Nenhuma entrega concluída hoje para fechar acerto.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#e5dcc8] text-xs uppercase text-[#6a604e]">
                  <th className="py-2">Entregador</th>
                  <th className="py-2">Entregas</th>
                  <th className="py-2">Dinheiro pendente</th>
                  <th className="py-2">Dinheiro recebido</th>
                  <th className="py-2">Km / Gasolina</th>
                  <th className="py-2">Total pedidos</th>
                  <th className="py-2 text-right">Taxas a pagar</th>
                </tr>
              </thead>
              <tbody>
                {painel.acertos.map((a) => (
                  <tr key={a.nomeEntregador} className="border-b border-[#f1eadd]">
                    <td className="py-2 font-bold text-[#1f1c17]">{a.nomeEntregador}</td>
                    <td className="py-2">{a.quantidadeEntregas}</td>
                    <td className="py-2 font-semibold text-amber-800">{CalculadoraFinanceira.formatarMoedaBRL(a.dinheiroPendenteCentavos)}</td>
                    <td className="py-2 font-semibold text-emerald-700">{CalculadoraFinanceira.formatarMoedaBRL(a.dinheiroRecebidoCentavos)}</td>
                    <td className="py-2 text-xs text-[#4d4435]">{(a.totalKmDecimos / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1 })} km · <strong className="text-[#7c5c1e]">{CalculadoraFinanceira.formatarMoedaBRL(a.custoGasolinaCentavos)}</strong></td>
                    <td className="py-2">{CalculadoraFinanceira.formatarMoedaBRL(a.totalPedidosCentavos)}</td>
                    <td className="py-2 text-right font-extrabold text-[#7c5c1e]">
                      {CalculadoraFinanceira.formatarMoedaBRL(a.totalTaxasCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </main>
  );
} 