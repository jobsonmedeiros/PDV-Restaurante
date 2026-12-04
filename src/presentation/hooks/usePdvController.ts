"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Produto } from "@/domain/entities/Produto";
import { Comanda, ItemComanda } from "@/domain/entities/Comanda";
import {
  CalculadoraFinanceira,
  FormaPagamentoEletronico,
  RegistroPagamentoEletronico,
  MovimentacaoNota,
} from "@/domain/services/CalculadoraFinanceira";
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
  criarCategoriaAction,
  criarProdutoAction,
  finalizarVendaPdvAction,
} from "@/actions/pagamentos";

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
  }, []);

  useEffect(() => {
    obterSessaoAtualAction().then((sessao) => {
      if (
        sessao &&
        (sessao.perfil === "CAIXA" || sessao.perfil === "GERENTE")
      ) {
        setOperadorLogado(sessao);
      }
      setVerificandoSessao(false);
    });
    sincronizarComBanco();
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
    if (!operadorLogado) return false;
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

  async function adicionarCategoria(nome: string) {
    if (!possuiPermissaoCaixa() || !nome.trim()) return;
    const res = await criarCategoriaAction(nome);
    if (res.sucesso) sincronizarComBanco();
  }

  async function adicionarProduto(
    nome: string,
    categoriaId: number,
    precoTexto: string,
  ) {
    if (!possuiPermissaoCaixa()) return;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(precoTexto);
    const res = await criarProdutoAction({
      nome,
      categoriaId,
      precoCentavos: centavos,
    });
    if (!res.sucesso) {
      setAvisoTela({
        tipo: "erro",
        texto: res.erro || "Erro ao cadastrar item.",
      });
      return;
    }
    setAvisoTela({
      tipo: "sucesso",
      texto: `Produto "${nome}" salvo no banco!`,
    });
    sincronizarComBanco();
  }

  function adicionarItemComanda(produto: Produto) {
    if (!comandaAtiva || !operadorLogado || !possuiPermissaoCaixa()) return;
    const item: ItemComanda = {
      id: `${Date.now()}-${Math.random()}`,
      produto,
      quantidade: 1,
      inseridoPorId: operadorLogado.id,
      inseridoPorNome: operadorLogado.nome,
    };
    comandaAtiva.adicionarItem(item);
    setVersaoEstado((v) => v + 1);
  }

  async function solicitarRemocaoItem(itemId: string) {
    if (!comandaAtiva || !operadorLogado || !possuiPermissaoCaixa()) return;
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
    if (!possuiPermissaoCaixa()) return;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(valorTexto);
    if (centavos <= 0) return;
    setPagamentos((atual) => [
      ...atual,
      { id: String(Date.now()), forma, valorCentavos: centavos },
    ]);
  }

  function registrarNota(tipo: "RECEBI" | "DEVOLVI", valorTexto: string) {
    if (!possuiPermissaoCaixa()) return;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(valorTexto);
    if (centavos <= 0) return;
    setMovimentacoesNotas((atual) => [
      ...atual,
      { id: String(Date.now()), tipo, valorCentavos: centavos },
    ]);
  }

  function editarNota(id: string, novoValorTexto: string) {
    if (!possuiPermissaoCaixa()) return;
    const centavos =
      CalculadoraFinanceira.converterTextoParaCentavos(novoValorTexto);
    setMovimentacoesNotas((atual) =>
      atual.map((m) => (m.id === id ? { ...m, valorCentavos: centavos } : m)),
    );
  }

  async function finalizarAtendimento() {
    if (!comandaAtiva || !possuiPermissaoCaixa()) {
      setAvisoTela({
        tipo: "erro",
        texto: "Apenas CAIXA ou GERENTE podem finalizar contas.",
      });
      return;
    }

    const itensMapeados = comandaAtiva.listarItens().map((i) => ({
      produtoId: i.produto.id,
      nomeHistorico: i.produto.nome,
      quantidade: i.quantidade,
      precoUnitarioCentavos: i.produto.precoCentavos,
      inseridoPorId: i.inseridoPorId,
    }));

    const resultado = await finalizarVendaPdvAction({
      modoOperacao,
      comandaSalaoId:
        modoOperacao === "PEDIDOS_SALAO" ? comandaAtiva.id : undefined,
      numeroComandaPapel,
      numeroMesa: mesaPapelSelecionada,
      itens: itensMapeados,
      pagamentosEletronicos: pagamentos,
      movimentacoesNotas,
    });

    if (!resultado.sucesso) {
      setAvisoTela({
        tipo: "erro",
        texto: resultado.erro || "Não foi possível finalizar.",
      });
      return;
    }

    if (modoOperacao === "COMANDA_PAPEL") {
      setComandaPapel(new Comanda(0, "", null, "Comanda Papel"));
      setNumeroComandaPapel("");
      setMesaPapelSelecionada(null);
    }

    setPagamentos([]);
    setMovimentacoesNotas([]);
    await sincronizarComBanco();
    setAvisoTela({
      tipo: "sucesso",
      texto: `Venda ${resultado.codigoDiario} salva no banco! Troco: ${CalculadoraFinanceira.formatarMoedaBRL(resultado.trocoCentavos || 0)}`,
    });
  }

  return {
    operadorLogado,
    verificandoSessao,
    autenticarOperador,
    encerrarSessaoOperador,
    modoOperacao,
    totalMesas,
    categorias,
    produtos,
    comandaAtiva,
    comandasSalao,
    comandaSalaoId,
    setComandaSalaoId,
    numeroComandaPapel,
    setNumeroComandaPapel,
    mesaPapelSelecionada,
    setMesaPapelSelecionada,
    pagamentos,
    setPagamentos,
    movimentacoesNotas,
    setMovimentacoesNotas,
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
    adicionarCategoria,
    adicionarProduto,
    adicionarItemComanda,
    solicitarRemocaoItem,
    registrarPagamento,
    registrarNota,
    editarNota,
    finalizarAtendimento,
  };
}
