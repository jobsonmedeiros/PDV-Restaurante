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
import { FinalizarComandaUseCase } from "@/application/use-cases/FinalizarComandaUseCase";
import { ValidadorAutorizacaoGerenteLocal } from "@/infrastructure/security/ValidadorAutorizacaoGerente";
import {
  obterSessaoAtualAction,
  encerrarSessaoAction,
} from "@/actions/autenticacao";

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

const OPERADORES_CADASTRADOS: Record<string, OperadorAutenticado> = {
  "1111": { id: 1, nome: "Caixa Principal", perfil: "CAIXA" },
  "2222": { id: 2, nome: "Garçom João", perfil: "GARCOM" },
  "1234": { id: 99, nome: "Gerente", perfil: "GERENTE" },
};

const validadorGerente = new ValidadorAutorizacaoGerenteLocal("1234");
const removerItemUseCase = new RemoverItemComandaUseCase(validadorGerente);
const finalizarComandaUseCase = new FinalizarComandaUseCase();

export function usePdvController() {
  const router = useRouter();
  const [operadorLogado, setOperadorLogado] = useState<OperadorAutenticado | null>(null);
  const [modoOperacao, setModoOperacao] = useState<ModoOperacao>("COMANDA_PAPEL");
  const [totalMesas, setTotalMesas] = useState<number>(15);
  const [versaoEstado, setVersaoEstado] = useState<number>(0);
  const [avisoTela, setAvisoTela] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);

  useEffect(() => {
    obterSessaoAtualAction().then((sessao) => {
      if (sessao && (sessao.perfil === "CAIXA" || sessao.perfil === "GERENTE")) {
        setOperadorLogado(sessao);
      }
    });
  }, []);

  const [categorias, setCategorias] = useState<Categoria[]>([
    { id: 1, nome: "Refeições" },
    { id: 2, nome: "Carnes Extras" },
    { id: 3, nome: "Bebidas" },
    { id: 4, nome: "Sobremesas" },
    { id: 5, nome: "Bomboniere" },
  ]);

  const [produtos, setProdutos] = useState<Produto[]>(() => [
    new Produto({ id: 1, nome: "Almoço", categoriaId: 1, precoCentavos: 2300 }),
    new Produto({ id: 2, nome: "Quentinha P", categoriaId: 1, precoCentavos: 1800 }),
    new Produto({ id: 3, nome: "Quentinha M", categoriaId: 1, precoCentavos: 2200 }),
    new Produto({ id: 4, nome: "Quentinha G", categoriaId: 1, precoCentavos: 2600 }),
    new Produto({ id: 5, nome: "Carne Extra (2 ped.)", categoriaId: 2, precoCentavos: 800 }),
    new Produto({ id: 6, nome: "Refrigerante Lata", categoriaId: 3, precoCentavos: 600 }),
    new Produto({ id: 7, nome: "Pudim", categoriaId: 4, precoCentavos: 700 }),
    new Produto({ id: 8, nome: "Bombom Sortido", categoriaId: 5, precoCentavos: 250 }),
  ]);
  const [numeroComandaPapel, setNumeroComandaPapel] = useState("");
  const [mesaPapelSelecionada, setMesaPapelSelecionada] = useState<number | null>(null);
  const [comandaPapel, setComandaPapel] = useState<Comanda>(
    () => new Comanda(0, "", null, "Comanda Papel")
  );

  const [comandasSalao, setComandasSalao] = useState<Comanda[]>(() => [
    new Comanda(101, "01", 4, "Carlos", [
      {
        id: "item-salao-1",
        produto: new Produto({ id: 1, nome: "Almoço", categoriaId: 1, precoCentavos: 2300 }),
        quantidade: 1,
        inseridoPorId: 2,
        inseridoPorNome: "Garçom João",
      },
    ]),
  ]);
  const [comandaSalaoId, setComandaSalaoId] = useState<number>(101);
  const [pagamentos, setPagamentos] = useState<RegistroPagamentoEletronico[]>([]);
  const [movimentacoesNotas, setMovimentacoesNotas] = useState<MovimentacaoNota[]>([]);

  const [modalPin, setModalPin] = useState<{
    aberto: boolean;
    titulo: string;
    descricao: string;
    erro: string | null;
    acaoPendente: ((pin: string) => Promise<void> | void) | null;
  }>({ aberto: false, titulo: "", descricao: "", erro: null, acaoPendente: null });

  const comandaAtiva = useMemo(() => {
    void versaoEstado;
    if (modoOperacao === "COMANDA_PAPEL") return comandaPapel;
    return comandasSalao.find((c) => c.id === comandaSalaoId) || comandasSalao[0];
  }, [modoOperacao, comandaPapel, comandasSalao, comandaSalaoId, versaoEstado]);

  const totalContaCentavos = comandaAtiva ? comandaAtiva.calcularTotalCentavos() : 0;

  const saldoRestanteCentavos = useMemo(
    () => CalculadoraFinanceira.calcularSaldoRestanteCentavos(totalContaCentavos, pagamentos, movimentacoesNotas),
    [totalContaCentavos, pagamentos, movimentacoesNotas]
  );

  const totalRecebidoDinheiroCentavos = useMemo(
    () => CalculadoraFinanceira.calcularTotalRecebidoDinheiroCentavos(movimentacoesNotas),
    [movimentacoesNotas]
  );

  const totalDevolvidoDinheiroCentavos = useMemo(
    () => CalculadoraFinanceira.calcularTotalDevolvidoDinheiroCentavos(movimentacoesNotas),
    [movimentacoesNotas]
  );

  const liquidoNotasCentavos = useMemo(
    () => CalculadoraFinanceira.calcularLiquidoDinheiroCentavos(movimentacoesNotas),
    [movimentacoesNotas]
  );

  const trocoCentavos = useMemo(
    () => CalculadoraFinanceira.calcularTrocoCentavos(totalContaCentavos, pagamentos, movimentacoesNotas),
    [totalContaCentavos, pagamentos, movimentacoesNotas]
  );

  function possuiPermissaoCaixa(): boolean {
    if (!operadorLogado) return false;
    return operadorLogado.perfil === "CAIXA" || operadorLogado.perfil === "GERENTE";
  }

  function autenticarOperador(pinDigitado: string): { sucesso: boolean; erro?: string } {
    const operador = OPERADORES_CADASTRADOS[pinDigitado.trim()];
    if (!operador) return { sucesso: false, erro: "PIN inválido." };
    if (operador.perfil !== "CAIXA" && operador.perfil !== "GERENTE") {
      return {
        sucesso: false,
        erro: `Acesso negado: apenas CAIXA ou GERENTE podem operar o caixa (Perfil: ${operador.perfil}).`,
      };
    }
    setOperadorLogado(operador);
    return { sucesso: true };
  }

  async function encerrarSessaoOperador() {
    await encerrarSessaoAction();
    setOperadorLogado(null);
    router.push("/login");
  }
  const solicitarAlteracaoModo = useCallback(() => {
    setModalPin({
      aberto: true,
      titulo: "Alterar Modo de Operação",
      descricao: "Apenas o gerente pode alternar entre Comanda de Papel e Pedidos do Salão.",
      erro: null,
      acaoPendente: (pin) => {
        if (!validadorGerente.validarPin(pin)) {
          setModalPin((m) => ({ ...m, erro: "PIN do gerente incorreto." }));
          return;
        }
        setModoOperacao((m) => (m === "COMANDA_PAPEL" ? "PEDIDOS_SALAO" : "COMANDA_PAPEL"));
        setModalPin((m) => ({ ...m, aberto: false }));
      },
    });
  }, []);

  const solicitarEdicaoTotalMesas = useCallback((novoTotal: number) => {
    if (!Number.isInteger(novoTotal) || novoTotal < 1 || novoTotal > 500) {
      setAvisoTela({ tipo: "erro", texto: "Informe um total de mesas entre 1 e 500." });
      return;
    }
    setModalPin({
      aberto: true,
      titulo: "Editar Total de Mesas",
      descricao: `Confirmar alteração do salão para ${novoTotal} mesas?`,
      erro: null,
      acaoPendente: (pin) => {
        if (!validadorGerente.validarPin(pin)) {
          setModalPin((m) => ({ ...m, erro: "PIN do gerente incorreto." }));
          return;
        }
        setTotalMesas(novoTotal);
        setModalPin((m) => ({ ...m, aberto: false }));
        setAvisoTela({ tipo: "sucesso", texto: `Salão atualizado para ${novoTotal} mesas.` });
      },
    });
  }, []);

  function adicionarCategoria(nome: string) {
    if (!possuiPermissaoCaixa() || !nome.trim()) return;
    setCategorias((atual) => [...atual, { id: Date.now(), nome: nome.trim() }]);
  }

  function adicionarProduto(nome: string, categoriaId: number, precoTexto: string) {
    if (!possuiPermissaoCaixa()) return;
    try {
      const centavos = CalculadoraFinanceira.converterTextoParaCentavos(precoTexto);
      const novoProduto = new Produto({ id: Date.now(), nome, categoriaId, precoCentavos: centavos });
      setProdutos((atual) => [...atual, novoProduto]);
      setAvisoTela(null);
    } catch (erro: unknown) {
      const mensagem = erro instanceof Error ? erro.message : "Erro ao cadastrar item.";
      setAvisoTela({ tipo: "erro", texto: mensagem });
    }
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
        descricao: resultado.mensagem || "Informe o PIN do gerente para remover este item.",
        erro: null,
        acaoPendente: async (pin) => {
          const tentativa = await removerItemUseCase.executar({
            comanda: comandaAtiva,
            itemId,
            usuarioSolicitanteId: operadorLogado.id,
            pinGerenteFornecido: pin,
          });
          if (!tentativa.sucesso) {
            setModalPin((m) => ({ ...m, erro: tentativa.mensagem || "PIN inválido." }));
            return;
          }
          setModalPin((m) => ({ ...m, aberto: false }));
          setVersaoEstado((v) => v + 1);
        },
      });
    }
  }

  function registrarPagamento(forma: FormaPagamentoEletronico, valorTexto: string) {
    if (!possuiPermissaoCaixa()) return;
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(valorTexto);
    if (centavos <= 0) return;
    setPagamentos((atual) => [...atual, { id: String(Date.now()), forma, valorCentavos: centavos }]);
  }

  function registrarNota(tipo: "RECEBI" | "DEVOLVI", valorTexto: string) {
    if (!possuiPermissaoCaixa()) return;
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(valorTexto);
    if (centavos <= 0) return;
    setMovimentacoesNotas((atual) => [...atual, { id: String(Date.now()), tipo, valorCentavos: centavos }]);
  }

  function editarNota(id: string, novoValorTexto: string) {
    if (!possuiPermissaoCaixa()) return;
    const centavos = CalculadoraFinanceira.converterTextoParaCentavos(novoValorTexto);
    setMovimentacoesNotas((atual) =>
      atual.map((m) => (m.id === id ? { ...m, valorCentavos: centavos } : m))
    );
  }

  function finalizarAtendimento() {
    if (!comandaAtiva || !possuiPermissaoCaixa()) {
      setAvisoTela({ tipo: "erro", texto: "Apenas CAIXA ou GERENTE podem finalizar contas." });
      return;
    }

    const exigeNumeroComanda = modoOperacao === "COMANDA_PAPEL";
    const resultado = finalizarComandaUseCase.executar({
      comanda: comandaAtiva,
      numeroComandaInformado: numeroComandaPapel,
      exigeNumeroComanda,
      pagamentosEletronicos: pagamentos,
      movimentacoesNotas,
      totalMesasConfiguradas: totalMesas,
    });

    if (!resultado.sucesso) {
      setAvisoTela({ tipo: "erro", texto: resultado.erro || "Não foi possível finalizar." });
      return;
    }

    if (modoOperacao === "COMANDA_PAPEL") {
      setComandaPapel(new Comanda(0, "", null, "Comanda Papel"));
      setNumeroComandaPapel("");
      setMesaPapelSelecionada(null);
    } else {
      setComandasSalao((lista) => lista.filter((c) => c.id !== comandaAtiva.id));
    }

    setPagamentos([]);
    setMovimentacoesNotas([]);
    setAvisoTela({
      tipo: "sucesso",
      texto: `Conta finalizada! Troco a devolver: ${CalculadoraFinanceira.formatarMoedaBRL(resultado.trocoCentavos || 0)}`,
    });
  }

  return {
    operadorLogado, autenticarOperador, encerrarSessaoOperador,
    modoOperacao, totalMesas, categorias, produtos, comandaAtiva, comandasSalao,
    comandaSalaoId, setComandaSalaoId, numeroComandaPapel, setNumeroComandaPapel,
    mesaPapelSelecionada, setMesaPapelSelecionada, pagamentos, setPagamentos,
    movimentacoesNotas, setMovimentacoesNotas, totalContaCentavos, saldoRestanteCentavos,
    totalRecebidoDinheiroCentavos, totalDevolvidoDinheiroCentavos,
    liquidoNotasCentavos, trocoCentavos, avisoTela, setAvisoTela, modalPin,
    fecharModalPin: () => setModalPin((m) => ({ ...m, aberto: false })),
    solicitarAlteracaoModo, solicitarEdicaoTotalMesas, adicionarCategoria, adicionarProduto,
    adicionarItemComanda, solicitarRemocaoItem, registrarPagamento, registrarNota,
    editarNota, finalizarAtendimento,
  };
}
