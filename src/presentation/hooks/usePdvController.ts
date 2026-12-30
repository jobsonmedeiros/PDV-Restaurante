"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { conferirHistoricoDinheiro } from "@/domain/services/ConferenciaPagamento";
import { criarChaveOperacao } from "./criarChaveOperacao";
import { useRouter } from "next/navigation";
import { Produto } from "@/domain/entities/Produto";
import { Comanda, ItemComanda } from "@/domain/entities/Comanda";
import {
  CalculadoraFinanceira,
  FormaPagamentoEletronico,
  RegistroPagamentoEletronico,
  MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";
import { lancarItemComandaAction, cancelarItemComandaAction } from "@/actions/comandas";
import type { DadosVenda } from "@/application/use-cases/RegistrarVendaUseCase";
import { RemoverItemComandaUseCase } from "@/application/use-cases/RemoverItemComandaUseCase";
import { ValidadorAutorizacaoGerentePrisma } from "@/infrastructure/security/ValidadorAutorizacaoGerente";
import {
  obterSessaoAtualAction,
  encerrarSessaoAction,
  autenticarOperadorAction,
} from "@/actions/autenticacao";
import {
  obterDadosPdvAction,
  alterarModoOperacaoAction,
  salvarTotalMesasAction,
  finalizarVendaPdvAction,
} from "@/actions/pagamentos";
import { sincronizarNuvemSilenciosamente } from "@/presentation/services/sincronizarNuvemSilenciosamente";

export type ModoOperacao = "COMANDA_PAPEL" | "PEDIDOS_SALAO";
export type PerfilUsuario = "CAIXA" | "GERENTE" | "GARCOM" | "COZINHA" | "BUFE";

export interface OperadorAutenticado {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

export interface Categoria {
  id: number;
  nome: string;
}

const validadorGerente = new ValidadorAutorizacaoGerentePrisma();
const removerItemUseCase = new RemoverItemComandaUseCase(validadorGerente);

export function usePdvController() {
  const router = useRouter();
  const [finalizando, setFinalizando] = useState(false);
  const [finalizacaoIncerta, setFinalizacaoIncerta] = useState(false);
  const enviando = useRef(false);
  const sincronizando = useRef(false);
  const vendaPendente = useRef<DadosVenda | null>(null);
  const contextoPagamento = useRef<{ comandaId: number; versao: number } | null>(null);
  const [operadorLogado, setOperadorLogado] =
    useState<OperadorAutenticado | null>(null);
  const [verificandoSessao, setVerificandoSessao] = useState<boolean>(true);

  const [modoOperacao, setModoOperacao] =
    useState<ModoOperacao>("COMANDA_PAPEL");
  const [totalMesas, setTotalMesas] = useState<number>(15);
  const [versaoEstado, setVersaoEstado] = useState<number>(0);
  const [avisoTela, setAvisoTela] = useState<{
    tipo: "erro" | "sucesso";
    texto: string;
  } | null>(null);

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);

  const [numeroComandaPapel, setNumeroComandaPapel] = useState("");
  const [vendaBalcao, setVendaBalcao] = useState(true);
  const [mesaPapelSelecionada, setMesaPapelSelecionada] = useState<
    number | null
  >(null);
  const [comandaPapel, setComandaPapel] = useState<Comanda>(
    () => new Comanda(0, "", null, "Comanda Papel"),
  );

  const [comandasSalao, setComandasSalao] = useState<Comanda[]>([]);
  const [comandaSalaoId, setComandaSalaoId] = useState<number>(0);
  const [pagamentos, setPagamentos] = useState<RegistroPagamentoEletronico[]>(
    [],
  );
  const [movimentacoesNotas, setMovimentacoesNotas] = useState<
    MovimentacaoNota[]
  >([]);
  const [modalPin, setModalPin] = useState<{
    aberto: boolean;
    titulo: string;
    descricao: string;
    erro: string | null;
    acaoPendente: ((pin: string) => Promise<void> | void) | null;
  }>({
    aberto: false,
    titulo: "",
    descricao: "",
    erro: null,
    acaoPendente: null,
  });

  const sincronizarComBanco = useCallback(async () => {
    if (sincronizando.current || enviando.current) return;
    sincronizando.current = true;
    try {
    const dados = await obterDadosPdvAction();
    setModoOperacao(dados.modoOperacao);
    setTotalMesas(dados.totalMesas);
    setCategorias(dados.categorias);
    setProdutos(
      dados.produtos.map(
        (p) =>
          new Produto({
            id: p.id,
            nome: p.nome,
            categoriaId: p.categoriaId,
            precoCentavos: p.precoCentavos,
            imagemUrl: p.imagemUrl,
          }),
      ),
    );

    const comandasMapeadas = dados.comandasAbertas.map((c) => {
      const itensAtivos: ItemComanda[] = c.itens
        .filter((i) => !i.cancelado)
        .map((i) => ({
          id: String(i.id),
          produto: new Produto({
            id: i.produtoId,
            nome: i.nomeHistorico,
            categoriaId: 1,
            precoCentavos: i.precoUnitarioCentavos,
          }),
          quantidade: i.quantidade,
          inseridoPorId: i.autorId,
          inseridoPorNome: i.autorNome,
        }));

      return new Comanda(
        c.id,
        c.codigoDiario,
        c.numeroMesa,
        c.nomeResponsavel,
        itensAtivos,
        c.versao,
      );
    });

    setComandasSalao(comandasMapeadas);
    if (comandasMapeadas.length > 0) {
      setComandaSalaoId((atual) =>
        comandasMapeadas.some((c) => c.id === atual)
          ? atual
          : comandasMapeadas[0].id,
      );
    }
    } catch {
      setAvisoTela({ tipo: "erro", texto: "Não foi possível atualizar. Confira a conexão com o servidor." });
    } finally { sincronizando.current = false; }
  }, []);

  useEffect(() => {
    let cancelado = false;
    let intervalo: ReturnType<typeof setInterval> | undefined;
    obterSessaoAtualAction().then(async sessao => {
      if (cancelado) return;
      if (sessao && (sessao.perfil === "CAIXA" || sessao.perfil === "GERENTE")) {
        setOperadorLogado(sessao);
        try {
          setVendaBalcao(localStorage.getItem("pdv-tipo-nova-venda") !== "COMANDA_PAPEL");
        } catch { /* Mantém venda de balcão se o armazenamento não estiver disponível. */ }
        const pendente = sessionStorage.getItem("pdv-venda-pendente");
        if (pendente) {
          try { vendaPendente.current = JSON.parse(pendente); setFinalizacaoIncerta(true); }
          catch { sessionStorage.removeItem("pdv-venda-pendente"); }
        }
        await sincronizarComBanco();
        if (!cancelado) intervalo = setInterval(sincronizarComBanco, 3000);
      }
      setVerificandoSessao(false);
    }).catch(() => { setVerificandoSessao(false); setAvisoTela({ tipo: "erro", texto: "Servidor indisponível. Tente entrar novamente." }); });
    return () => { cancelado = true; if (intervalo) clearInterval(intervalo); };
  }, [sincronizarComBanco]);

  const comandaAtiva = useMemo(() => {
    void versaoEstado;
    if (modoOperacao === "COMANDA_PAPEL") return comandaPapel;
    return (
      comandasSalao.find((c) => c.id === comandaSalaoId) || comandasSalao[0]
    );
  }, [modoOperacao, comandaPapel, comandasSalao, comandaSalaoId, versaoEstado]);

  const totalContaCentavos = comandaAtiva
    ? comandaAtiva.calcularTotalCentavos()
    : 0;

  const saldoRestanteCentavos = useMemo(
    () =>
      CalculadoraFinanceira.calcularSaldoRestanteCentavos(
        totalContaCentavos,
        pagamentos,
        movimentacoesNotas,
      ),
    [totalContaCentavos, pagamentos, movimentacoesNotas],
  );

  const totalRecebidoDinheiroCentavos = useMemo(
    () =>
      CalculadoraFinanceira.calcularTotalRecebidoDinheiroCentavos(
        movimentacoesNotas,
      ),
    [movimentacoesNotas],
  );

  const totalDevolvidoDinheiroCentavos = useMemo(
    () =>
      CalculadoraFinanceira.calcularTotalDevolvidoDinheiroCentavos(
        movimentacoesNotas,
      ),
    [movimentacoesNotas],
  );

  const liquidoNotasCentavos = useMemo(
    () =>
      CalculadoraFinanceira.calcularLiquidoDinheiroCentavos(movimentacoesNotas),
    [movimentacoesNotas],
  );

  const trocoCentavos = useMemo(
    () =>
      CalculadoraFinanceira.calcularTrocoCentavos(
        totalContaCentavos,
        pagamentos,
        movimentacoesNotas,
      ),
    [totalContaCentavos, pagamentos, movimentacoesNotas],
  );

  function possuiPermissaoCaixa(): boolean {
    if (!operadorLogado || enviando.current || vendaPendente.current) return false;
    return (
      operadorLogado.perfil === "CAIXA" || operadorLogado.perfil === "GERENTE"
    );
  }

  async function autenticarOperador(
    pinDigitado: string,
  ): Promise<{ sucesso: boolean; erro?: string }> {
    const res = await autenticarOperadorAction(pinDigitado, true);
    if (!res.sucesso || !res.operador) {
      return { sucesso: false, erro: res.erro || "Acesso negado." };
    }
    setOperadorLogado(res.operador);
    sincronizarComBanco();
    return { sucesso: true };
  }

  async function encerrarSessaoOperador() {
    if (enviando.current || vendaPendente.current) { setAvisoTela({ tipo: "erro", texto: "Verifique o fechamento pendente antes de sair." }); return; }
    await encerrarSessaoAction();
    setOperadorLogado(null);
    router.push("/login");
  }
  const solicitarAlteracaoModo = useCallback(() => {
    const proximoModo =
      modoOperacao === "COMANDA_PAPEL" ? "PEDIDOS_SALAO" : "COMANDA_PAPEL";
    setModalPin({
      aberto: true,
      titulo: "Alterar Modo de Operação",
      descricao:
        "Apenas o gerente pode alternar entre Comanda de Papel e Pedidos do Salão.",
      erro: null,
      acaoPendente: async (pin) => {
        const res = await alterarModoOperacaoAction(proximoModo, pin);
        if (!res.sucesso) {
          setModalPin((m) => ({
            ...m,
            erro: res.erro || "PIN do gerente incorreto.",
          }));
          return;
        }
        setModoOperacao(proximoModo);
        setModalPin((m) => ({ ...m, aberto: false }));
        sincronizarComBanco();
      },
    });
  }, [modoOperacao, sincronizarComBanco]);

  const solicitarEdicaoTotalMesas = useCallback((novoTotal: number) => {
    if (!Number.isInteger(novoTotal) || novoTotal < 1 || novoTotal > 500) {
      setAvisoTela({
        tipo: "erro",
        texto: "Informe um total de mesas entre 1 e 500.",
      });
      return;
    }
    setModalPin({
      aberto: true,
      titulo: "Editar Total de Mesas",
      descricao: `Confirmar alteração do salão para ${novoTotal} mesas?`,
      erro: null,
      acaoPendente: async (pin) => {
        const res = await salvarTotalMesasAction(novoTotal, pin);
        if (!res.sucesso) {
          setModalPin((m) => ({
            ...m,
            erro: res.erro || "PIN do gerente incorreto.",
          }));
          return;
        }
        setTotalMesas(novoTotal);
        setModalPin((m) => ({ ...m, aberto: false }));
        setAvisoTela({
          tipo: "sucesso",
          texto: `Salão atualizado para ${novoTotal} mesas.`,
        });
      },
    });
  }, []);

  async function adicionarItemComanda(produto: Produto) {
    if (!comandaAtiva || !operadorLogado || !possuiPermissaoCaixa()) return;
    if (modoOperacao === "PEDIDOS_SALAO") {
      const resultado = await lancarItemComandaAction({ comandaId: comandaAtiva.id, produtoId: produto.id, quantidade: 1 });
      if (!resultado.sucesso) setAvisoTela({ tipo: "erro", texto: resultado.erro });
      await sincronizarComBanco(); return;
    }
    const item: ItemComanda = {
      id: `${Date.now()}-${Math.random()}`,
      produto,
      quantidade: 1,
      inseridoPorId: operadorLogado.id,
      inseridoPorNome: operadorLogado.nome,
    };
    comandaAtiva.adicionarOuIncrementarItem(item);
    setVersaoEstado((v) => v + 1);
  }

  async function solicitarRemocaoItem(itemId: string) {
    if (!comandaAtiva || !operadorLogado || !possuiPermissaoCaixa()) return;
    if (modoOperacao === "PEDIDOS_SALAO") {
      const resultado = await cancelarItemComandaAction(Number(itemId));
      if (!resultado.sucesso && "exigePinGerente" in resultado && resultado.exigePinGerente) {
        setModalPin({ aberto: true, titulo: "Autorizar cancelamento",
          descricao: resultado.erro ?? "Informe o PIN do gerente para cancelar este item.", erro: null,
          acaoPendente: async pin => {
            const tentativa = await cancelarItemComandaAction(Number(itemId), pin);
            if (!tentativa.sucesso) {
              setModalPin(m => ({ ...m, erro: tentativa.erro ?? "Não foi possível confirmar a autorização." }));
              return;
            }
            setModalPin(m => ({ ...m, aberto: false })); await sincronizarComBanco();
          } });
      } else if (!resultado.sucesso) {
        setAvisoTela({ tipo: "erro", texto: resultado.erro ?? "Não foi possível cancelar o item." });
      }
      await sincronizarComBanco(); return;
    }
    const resultado = await removerItemUseCase.executar({
      comanda: comandaAtiva,
      itemId,
      usuarioSolicitanteId: operadorLogado.id,
    });

    if (resultado.sucesso) {
      setVersaoEstado((v) => v + 1);
      return;
    }

    if (resultado.exigeAutorizacao) {
      setModalPin({
        aberto: true,
        titulo: "Autorização Necessária",
        descricao:
          resultado.mensagem ||
          "Informe o PIN do gerente para remover este item.",
        erro: null,
        acaoPendente: async (pin) => {
          const tentativa = await removerItemUseCase.executar({
            comanda: comandaAtiva,
            itemId,
            usuarioSolicitanteId: operadorLogado.id,
            pinGerenteFornecido: pin,
          });
          if (!tentativa.sucesso) {
            setModalPin((m) => ({
              ...m,
              erro: tentativa.mensagem || "PIN inválido.",
            }));
            return;
          }
          setModalPin((m) => ({ ...m, aberto: false }));
          setVersaoEstado((v) => v + 1);
        },
      });
    }
  }

  function registrarPagamento(
    forma: FormaPagamentoEletronico,
    valorTexto: string,
  ) {
    if (!possuiPermissaoCaixa()) return false;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(valorTexto);
    if (centavos <= 0) {
      setAvisoTela({ tipo: "erro", texto: "Informe um valor válido para o pagamento eletrônico." });
      return false;
    }
    if (centavos > saldoRestanteCentavos) {
      setAvisoTela({
        tipo: "erro",
        texto: `O pagamento excede o saldo restante de ${CalculadoraFinanceira.formatarMoedaBRL(saldoRestanteCentavos)}.`,
      });
      return false;
    }
    contextoPagamento.current ??= comandaAtiva ? { comandaId: comandaAtiva.id, versao: comandaAtiva.versao } : null;
    setPagamentos((atual) => [
      ...atual,
      { id: criarChaveOperacao(), forma, valorCentavos: centavos },
    ]);
    return true;
  }

  function registrarNota(tipo: "RECEBI" | "DEVOLVI", valorTexto: string) {
    if (!possuiPermissaoCaixa()) return false;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(valorTexto);
    if (centavos <= 0) {
      setAvisoTela({ tipo: "erro", texto: "Informe um valor válido para a movimentação em dinheiro." });
      return false;
    }
    const movimento = { id: criarChaveOperacao(), tipo, valorCentavos: centavos };
    try {
      conferirHistoricoDinheiro([...movimentacoesNotas, movimento]);
    } catch (erro) {
      setAvisoTela({
        tipo: "erro",
        texto: erro instanceof Error ? erro.message : "Não foi possível registrar a movimentação em dinheiro.",
      });
      return false;
    }
    contextoPagamento.current ??= comandaAtiva ? { comandaId: comandaAtiva.id, versao: comandaAtiva.versao } : null;
    setMovimentacoesNotas((atual) => [
      ...atual,
      movimento,
    ]);
    return true;
  }

  function editarNota(id: string, novoValorTexto: string) {
    if (!possuiPermissaoCaixa()) return false;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(novoValorTexto);
    const movimentoOriginal = movimentacoesNotas.find((movimento) => movimento.id === id);
    if (!movimentoOriginal || centavos <= 0) {
      setAvisoTela({ tipo: "erro", texto: "Informe um valor válido para a movimentação em dinheiro." });
      return false;
    }
    const movimentacoesAtualizadas = movimentacoesNotas.map((movimento) =>
      movimento.id === id ? { ...movimento, valorCentavos: centavos } : movimento,
    );
    const historicoAtualizado = CalculadoraFinanceira.detalharHistoricoNotas(movimentacoesAtualizadas);
    if (historicoAtualizado.some((movimento) => movimento.saldoCentavos < 0)) {
      setAvisoTela({ tipo: "erro", texto: "A devolução não pode superar o dinheiro recebido até aquele momento." });
      return false;
    }
    setMovimentacoesNotas(movimentacoesAtualizadas);
    return true;
  }

  function removerNota(id: string) {
    if (!possuiPermissaoCaixa()) return;
    const novas = movimentacoesNotas.filter(movimento => movimento.id !== id);
    try { conferirHistoricoDinheiro(novas); setMovimentacoesNotas(novas); }
    catch (erro) { setAvisoTela({ tipo: "erro", texto: erro instanceof Error ? erro.message : "Não foi possível corrigir o histórico." }); }
  }

  async function finalizarAtendimento() {
    if (enviando.current || !operadorLogado) return;
    if (!vendaPendente.current && !comandaAtiva) return;
    const balcao = modoOperacao === "COMANDA_PAPEL" && vendaBalcao;
    const dados: DadosVenda = vendaPendente.current ?? {
      chaveOperacao: criarChaveOperacao(), modoOperacao,
      comandaSalaoId: modoOperacao === "PEDIDOS_SALAO" ? comandaAtiva!.id : undefined,
      versaoComanda: contextoPagamento.current?.versao ?? comandaAtiva!.versao,
      vendaBalcao: balcao, numeroComandaPapel: balcao ? undefined : numeroComandaPapel,
      numeroMesa: balcao ? null : mesaPapelSelecionada,
      itens: comandaAtiva!.listarItens().map(i => ({ produtoId: i.produto.id, quantidade: i.quantidade, precoUnitarioCentavos: i.produto.precoCentavos })),
      pagamentosEletronicos: pagamentos, movimentacoesNotas,
    };
    if (contextoPagamento.current && contextoPagamento.current.comandaId !== comandaAtiva?.id && !vendaPendente.current) {
      setAvisoTela({ tipo: "erro", texto: "Os pagamentos pertencem a outra comanda. Limpe a conferência e registre novamente." }); return;
    }
    enviando.current = true; setFinalizando(true);
    vendaPendente.current = dados;
    try {
      sessionStorage.setItem("pdv-venda-pendente", JSON.stringify(dados));
      const resultado = await finalizarVendaPdvAction(dados);
      if (!resultado.sucesso && resultado.resultadoIncerto) { setFinalizacaoIncerta(true); setAvisoTela({ tipo: "erro", texto: resultado.erro + " Clique em Verificar fechamento." }); return; }
      vendaPendente.current = null; sessionStorage.removeItem("pdv-venda-pendente"); setFinalizacaoIncerta(false);
      if (!resultado.sucesso) { setAvisoTela({ tipo: "erro", texto: resultado.erro }); return; }
      if (dados.modoOperacao === "COMANDA_PAPEL") { setComandaPapel(new Comanda(0, "", null, "Comanda Papel")); setNumeroComandaPapel(""); setMesaPapelSelecionada(null); }
      setPagamentos([]); setMovimentacoesNotas([]); contextoPagamento.current = null;
      setAvisoTela({ tipo: "sucesso", texto: "Venda " + resultado.codigoDiario + " registrada com confirmação manual." });
      void sincronizarNuvemSilenciosamente();
      router.push("/vendas/" + resultado.comandaId + "/recibo");
    } catch {
      setFinalizacaoIncerta(true);
      setAvisoTela({ tipo: "erro", texto: "A resposta do servidor não chegou. Clique em Verificar fechamento para consultar a mesma operação com segurança." });
    } finally {
      enviando.current = false; setFinalizando(false); await sincronizarComBanco();
    }
  }

  function selecionarComanda(id: number) {
    if (enviando.current || vendaPendente.current) return;
    if (pagamentos.length || movimentacoesNotas.length) {
      setAvisoTela({ tipo: "erro", texto: "Limpe a conferência de pagamento antes de trocar de comanda." }); return;
    }
    contextoPagamento.current = null; setComandaSalaoId(id);
  }
  function limparConferencia() {
    if (enviando.current || vendaPendente.current) return;
    if (movimentacoesNotas.length > 0) {
      setAvisoTela({
        tipo: "erro",
        texto: "Há movimentações de dinheiro registradas. Não limpe a conferência; corrija somente os lançamentos incorretos no histórico.",
      });
      return;
    }
    setPagamentos([]); setMovimentacoesNotas([]); contextoPagamento.current = null;
  }

  return {
    operadorLogado,
    verificandoSessao,
    finalizando,
    finalizacaoIncerta,
    limparConferencia,
    autenticarOperador,
    encerrarSessaoOperador,
    modoOperacao,
    totalMesas,
    categorias,
    produtos,
    comandaAtiva,
    comandasSalao,
    comandaSalaoId,
    setComandaSalaoId: selecionarComanda,
    numeroComandaPapel,
    vendaBalcao,
    alterarVendaBalcao: (balcao: boolean) => {
      if (!possuiPermissaoCaixa()) return;
      setVendaBalcao(balcao); setAvisoTela(null);
      try {
        localStorage.setItem("pdv-tipo-nova-venda", balcao ? "BALCAO" : "COMANDA_PAPEL");
      } catch { /* A seleção continua válida durante este atendimento. */ }
    },
    setNumeroComandaPapel,
    mesaPapelSelecionada,
    setMesaPapelSelecionada,
    pagamentos,
    setPagamentos,
    movimentacoesNotas,
    totalContaCentavos,
    saldoRestanteCentavos,
    totalRecebidoDinheiroCentavos,
    totalDevolvidoDinheiroCentavos,
    liquidoNotasCentavos,
    trocoCentavos,
    avisoTela,
    setAvisoTela,
    modalPin,
    fecharModalPin: () => setModalPin((m) => ({ ...m, aberto: false })),
    solicitarAlteracaoModo,
    solicitarEdicaoTotalMesas,
    adicionarItemComanda,
    solicitarRemocaoItem,
    registrarPagamento,
    registrarNota,
    editarNota,
    removerNota,
    finalizarAtendimento,
  };
}
