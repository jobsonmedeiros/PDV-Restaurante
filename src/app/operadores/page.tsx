"use client";
import { useCallback, useEffect, useState } from "react";
import { listarOperadoresGestaoAction, salvarOperadorAction } from "@/actions/operadores";
import type { PerfilUsuario } from "@/actions/autenticacao";
import { NavegacaoCadastros } from "@/presentation/components/NavegacaoCadastros";
export default function Operadores() {
  const [operadores, setOperadores] = useState<Awaited<ReturnType<typeof listarOperadoresGestaoAction>>>([]);
  const [id, setId] = useState<number>(); const [nome, setNome] = useState("");
  const [perfil, setPerfil] = useState<PerfilUsuario>("CAIXA"); const [ativo, setAtivo] = useState(true);
  const [novoPin, setNovoPin] = useState(""); const [pinGerente, setPinGerente] = useState("");
  const [aviso, setAviso] = useState(""); const [salvando, setSalvando] = useState(false);
  const carregar = useCallback(async () => { try { setOperadores(await listarOperadoresGestaoAction()); } catch { setAviso("Acesso exclusivo do gerente. Faça login para continuar."); } }, []);
  useEffect(() => { listarOperadoresGestaoAction().then(setOperadores).catch(() => setAviso("Acesso exclusivo do gerente.")); }, []);
  return (
    <main className="pagina-operadores">
      <header className="cabecalho-pagina">
        <div>
          <h1>Equipe e operadores</h1>
          <p>Cadastre e gerencie os acessos da equipe.</p>
        </div>
      </header>
      <NavegacaoCadastros />
      {aviso && <p role="status" className="aviso-operadores">{aviso}</p>}

      <div className="grade-operadores">
        <section className="lista-operadores" aria-labelledby="titulo-equipe">
          <div className="cabecalho-lista-operadores">
            <h2 id="titulo-equipe">Equipe cadastrada</h2>
            <button
              type="button"
              onClick={() => {
                setId(undefined);
                setNome("");
                setNovoPin("");
                setAtivo(true);
              }}
            >
              Novo operador
            </button>
          </div>
          <div className="opcoes-operadores">
            {operadores.map((operador) => (
              <button
                type="button"
                key={operador.id}
                aria-pressed={id === operador.id}
                className={id === operador.id ? "selecionado" : ""}
                onClick={() => {
                  setId(operador.id);
                  setNome(operador.nome);
                  setPerfil(operador.perfil);
                  setAtivo(operador.ativo);
                  setNovoPin("");
                }}
              >
                <strong>{operador.nome}</strong>
                <span>{operador.perfil}{operador.ativo ? "" : " · Inativo"}</span>
              </button>
            ))}
            {!operadores.length && <p>Nenhum operador cadastrado.</p>}
          </div>
        </section>

        <form
          className="formulario-operador"
          onSubmit={async (evento) => {
            evento.preventDefault();
            if (salvando) return;
            setSalvando(true);
            try {
              const resultado = await salvarOperadorAction({
                id,
                nome,
                perfil,
                ativo,
                novoPin,
                pinGerente,
              });
              setAviso(resultado.sucesso ? "Operador salvo. Sessões anteriores foram encerradas." : resultado.erro);
              setNovoPin("");
              setPinGerente("");
              if (resultado.sucesso) await carregar();
            } catch {
              setAviso("Servidor indisponível. Confira o cadastro antes de repetir.");
            } finally {
              setSalvando(false);
            }
          }}
        >
          <h2>{id ? "Editar operador" : "Novo operador"}</h2>
          <fieldset disabled={salvando}>
            <label>
              Nome
              <input required value={nome} maxLength={100} onChange={(evento) => setNome(evento.target.value)} />
            </label>
            <div className="perfis-operador" role="group" aria-label="Perfil do operador">
              {(["GERENTE", "CAIXA", "GARCOM", "COZINHA", "BUFE"] as const).map((perfilOperador) => (
                <button
                  type="button"
                  key={perfilOperador}
                  aria-pressed={perfilOperador === perfil}
                  className={perfilOperador === perfil ? "selecionado" : ""}
                  onClick={() => setPerfil(perfilOperador)}
                >
                  {perfilOperador}
                </button>
              ))}
            </div>
            <label className="controle-ativo">
              <input type="checkbox" checked={ativo} onChange={(evento) => setAtivo(evento.target.checked)} />
              Ativo
            </label>
            <label>
              {id ? "Novo PIN (vazio mantém o atual)" : "PIN pessoal"}
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={novoPin}
                maxLength={8}
                onChange={(evento) => setNovoPin(evento.target.value)}
              />
            </label>
            <label>
              PIN do gerente para autorizar
              <input
                required
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pinGerente}
                maxLength={8}
                onChange={(evento) => setPinGerente(evento.target.value)}
              />
            </label>
            <button className="botao-salvar-operador" type="submit">
              {salvando ? "Salvando…" : "Salvar operador"}
            </button>
          </fieldset>
        </form>
      </div>
    </main>
  );
}
