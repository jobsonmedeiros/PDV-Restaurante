"use client";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  autenticarOperadorAction,
  listarOperadoresAtivosAction,
  PerfilUsuario,
} from "@/actions/autenticacao";

interface OperadorCard {
  id: number;
  nome: string;
  perfil: PerfilUsuario;
}

const nomesFuncoes: Record<PerfilUsuario, string> = { GERENTE: "Gerente", CAIXA: "Caixa", GARCOM: "Garçom", COZINHA: "Cozinha", BUFE: "Bufê" };

const imagensLogin = Array.from(
  { length: 9 },
  (_, indice) => `/imagens-login/img%20(${indice + 1}).jpg`,
);
const chaveUltimaImagemLogin = "restaurante-chef-ultima-imagem-login";
let armazenamentoLoginDisponivel = true;

function obterUltimaImagemLogin(): number | null {
  if (!armazenamentoLoginDisponivel) return null;
  try {
    const valorSalvo = window.localStorage.getItem(chaveUltimaImagemLogin);
    const indice = valorSalvo === null ? Number.NaN : Number(valorSalvo);
    return Number.isInteger(indice) && indice >= 0 && indice < imagensLogin.length
      ? indice
      : null;
  } catch (erro) {
    armazenamentoLoginDisponivel = false;
    console.error("Não foi possível recuperar a última imagem do login.", erro);
    return null;
  }
}

function salvarUltimaImagemLogin(indice: number): void {
  if (!armazenamentoLoginDisponivel) return;
  try {
    window.localStorage.setItem(chaveUltimaImagemLogin, String(indice));
  } catch (erro) {
    armazenamentoLoginDisponivel = false;
    console.error("Não foi possível salvar a última imagem do login.", erro);
  }
}

export default function PaginaLogin() {
  const router = useRouter();
  const [operadores, setOperadores] = useState<OperadorCard[]>([]);
  const [selecionadoId, setSelecionadoId] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [imagemAtual, setImagemAtual] = useState<number | null>(null);
  const [imagemAnterior, setImagemAnterior] = useState<number | null>(null);
  const imagemAtualRef = useRef<number | null>(null);
  const campoPinRef = useRef<HTMLInputElement>(null);
  const selecionado = operadores.find(operador => operador.id === selecionadoId);

  useEffect(() => {
    listarOperadoresAtivosAction().then((lista) => {
      setOperadores(lista);
      if (lista.length > 0) setSelecionadoId(lista[0].id);
    }).catch(() => setErro("Servidor indisponível. Verifique a configuração local."));
  }, []);

  useEffect(() => {
    const ultimaImagem = obterUltimaImagemLogin();
    const quantidadePossivel = imagensLogin.length - (ultimaImagem === null ? 0 : 1);
    const sorteada = Math.floor(Math.random() * quantidadePossivel);
    const inicial = ultimaImagem !== null && sorteada >= ultimaImagem ? sorteada + 1 : sorteada;
    imagemAtualRef.current = inicial;
    salvarUltimaImagemLogin(inicial);
    const quadro = window.requestAnimationFrame(() => setImagemAtual(inicial));

    let intervalo: number | undefined;
    const avancarImagem = () => {
      const atual = imagemAtualRef.current;
      if (atual === null) return;
      const seguinte = (atual + 1) % imagensLogin.length;
      imagemAtualRef.current = seguinte;
      setImagemAnterior(atual);
      setImagemAtual(seguinte);
      salvarUltimaImagemLogin(seguinte);
    };
    const sincronizarReproducao = () => {
      if (intervalo !== undefined) window.clearInterval(intervalo);
      intervalo = undefined;
      if (!document.hidden) intervalo = window.setInterval(avancarImagem, 6000);
    };

    document.addEventListener("visibilitychange", sincronizarReproducao);
    sincronizarReproducao();
    return () => {
      if (intervalo !== undefined) window.clearInterval(intervalo);
      window.cancelAnimationFrame(quadro);
      document.removeEventListener("visibilitychange", sincronizarReproducao);
    };
  }, []);

  useEffect(() => {
    if (
      selecionado &&
      window.matchMedia("(min-width: 761px) and (pointer: fine)").matches
    ) {
      campoPinRef.current?.focus({ preventScroll: true });
    }
  }, [selecionado]);

  async function confirmarAcesso(e: React.FormEvent) {
    e.preventDefault();
    if (!selecionadoId) {
      setErro("Selecione seu nome para continuar.");
      return;
    }
    if (!pin) {
      setErro("Digite seu PIN pessoal.");
      return;
    }

    setCarregando(true);
    setErro("");

    let resposta;
    try { resposta = await autenticarOperadorAction(pin, false, selecionadoId ?? undefined); }
    catch { setErro("Servidor indisponível. Verifique sua conexão."); setCarregando(false); return; }
    setCarregando(false);

    if (!resposta.sucesso || !resposta.operador) {
      setErro(resposta.erro || "PIN inválido.");
      setPin("");
      return;
    }

    if (resposta.operador.perfil === "CAIXA" || resposta.operador.perfil === "GERENTE") {
      router.push("/pdv");
    } else {
      router.push("/painel");
    }
  }

  function inserirDigito(digito: string) {
    if (carregando || !selecionado) return;
    setErro("");
    setPin((atual) => atual.length < 8 ? atual + digito : atual);
  }

  function apagarUltimoDigito() {
    if (carregando || !selecionado) return;
    setErro("");
    setPin((atual) => atual.slice(0, -1));
  }

  function limparPin() {
    if (carregando || !selecionado) return;
    setErro("");
    setPin("");
  }

  return (
    <main className="pagina-login">
      <div className="fundo-login" aria-hidden="true">
        {imagemAtual !== null && (
          <>
            {imagemAnterior !== null && (
              <div
                className="imagem-fundo-login"
                style={{ backgroundImage: `url("${imagensLogin[imagemAnterior]}")` }}
              />
            )}
            <div
              className="imagem-fundo-login ativa"
              style={{ backgroundImage: `url("${imagensLogin[imagemAtual]}")` }}
            />
          </>
        )}
      </div>
      <section className="acesso-login" aria-labelledby="titulo-login">
        <div className="marca-login">
          <div className="logo-chef-moldura">
            <Image
              className="logo-chef-login"
              src="/logo-chef-login.jpg"
              alt="Logo Restaurante do Chef"
              fill
              sizes="160px"
              priority
            />
          </div>
          <div className="texto-marca-login">
            <h1 id="titulo-login">Sistema PDV &amp; Caixa</h1>
            <p className="instrucao-login">
              Selecione seu nome e informe o PIN.
            </p>
          </div>
        </div>

        <div className="operadores-login" role="group" aria-label="Selecione seu nome">
          {operadores.map((operador) => (
            <button
              disabled={carregando}
              type="button"
              key={operador.id}
              title={nomesFuncoes[operador.perfil]}
              className={selecionadoId === operador.id ? "selecionado" : ""}
              aria-pressed={selecionadoId === operador.id}
              onClick={() => {
                setSelecionadoId(operador.id);
                setPin("");
                setErro("");
              }}
            >
              <span>{operador.nome}</span>
            </button>
          ))}
        </div>

        {operadores.length === 0 && !erro && (
          <p className="instrucao-login">Nenhum operador disponível.</p>
        )}

        <form onSubmit={confirmarAcesso}>
          <label htmlFor="pin-operador">PIN pessoal</label>
          <input
            id="pin-operador"
            ref={campoPinRef}
            className="pin-login"
            disabled={carregando || !selecionado}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            value={pin}
            onChange={(evento) => {
              setErro("");
              setPin(evento.target.value.replace(/\D/g, "").slice(0, 8));
            }}
            placeholder="Digite seu PIN"
          />
          <div className="teclado-login" role="group" aria-label="Teclado numérico do PIN">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digito) => (
              <button
                key={digito}
                type="button"
                disabled={carregando || !selecionado}
                onClick={() => inserirDigito(digito)}
              >
                {digito}
              </button>
            ))}
            <button
              className="tecla-auxiliar"
              type="button"
              aria-label="Limpar PIN"
              disabled={carregando || !selecionado}
              onClick={limparPin}
            >
              Limpar
            </button>
            <button
              type="button"
              disabled={carregando || !selecionado}
              onClick={() => inserirDigito("0")}
            >
              0
            </button>
            <button
              className="tecla-auxiliar"
              type="button"
              aria-label="Apagar último dígito"
              disabled={carregando || !selecionado}
              onClick={apagarUltimoDigito}
            >
              Apagar
            </button>
          </div>
          {erro && <p role="alert" className="erro-login">{erro}</p>}
          <button
            className="entrar-login"
            type="submit"
            disabled={carregando || !selecionado}
          >
            <span>{carregando ? "Verificando…" : "Entrar"}</span>
            <ArrowRight size={19} />
          </button>
        </form>
      </section>
    </main>
  );
}