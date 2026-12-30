"use client";
import { useCallback, useEffect, useState } from "react";
import {
  criarAreaEquipeAction,
  excluirAreaEquipeAction,
  listarAreasEquipeAction,
  listarOperadoresGestaoAction,
  salvarOperadorAction,
} from "@/actions/operadores";
import type { PerfilUsuario } from "@/actions/autenticacao";
import { NavegacaoCadastros } from "@/presentation/components/NavegacaoCadastros";

type OperadorGestao = Awaited<ReturnType<typeof listarOperadoresGestaoAction>>[number];
type AreaEquipeResumo = Awaited<ReturnType<typeof listarAreasEquipeAction>>[number];

export default function Operadores() {
  const [operadores, setOperadores] = useState<OperadorGestao[]>([]);
  const [areas, setAreas] = useState<AreaEquipeResumo[]>([]);
  const [id, setId] = useState<number>();
  const [nome, setNome] = useState("");
  const [perfil, setPerfil] = useState<PerfilUsuario>("CAIXA");
  const [areaId, setAreaId] = useState<string | null>(null);
  const [ativo, setAtivo] = useState(true);
  const [novoPin, setNovoPin] = useState("");
  const [pinGerente, setPinGerente] = useState("");
  const [novaArea, setNovaArea] = useState("");
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [salvandoArea, setSalvandoArea] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [listaOperadores, listaAreas] = await Promise.all([
        listarOperadoresGestaoAction(),
        listarAreasEquipeAction(),
      ]);
      setOperadores(listaOperadores);
      setAreas(listaAreas);
    } catch {
      setAviso("Acesso exclusivo do gerente. Faça login para continuar.");
    }
  }, []);

  useEffect(() => {
    Promise.all([listarOperadoresGestaoAction(), listarAreasEquipeAction()])
      .then(([listaOperadores, listaAreas]) => {
        setOperadores(listaOperadores);
        setAreas(listaAreas);
      })
      .catch(() => setAviso("Acesso exclusivo do gerente."));
  }, []);

  const nomeArea = (valor?: string | null) =>
    valor ? areas.find((a) => a.id === valor)?.nome ?? null : null;

  return (
    <main className="pagina-operadores">
      <header className="cabecalho-pagina">
        <div>
          <h1>Equipe e operadores</h1>
          <p>Cadastre acessos e organize os funcionários por área do restaurante.</p>
        </div>
      </header>
      <NavegacaoCadastros />
      {aviso && <p role="status" className="aviso-operadores">{aviso}</p>}

      <div className="grade-operadores">
        <div style={{ display: "grid", gap: "1rem", alignContent: "start" }}>
          <section className="lista-operadores" aria-labelledby="titulo-equipe">
            <div className="cabecalho-lista-operadores">
              <h2 id="titulo-equipe">Equipe cadastrada</h2>
              <button
                type="button"
                onClick={() => {
                  setId(undefined);
                  setNome("");
                  setPerfil("CAIXA");
                  setAreaId(null);
                  setNovoPin("");
                  setPinGerente("");
                  setAtivo(true);
                }}
              >
                Novo operador
              </button>
            </div>
            <div className="opcoes-operadores">
              {operadores.map((operador) => {
                const areaDoOperador = nomeArea(operador.areaId);
                return (
                  <button
                    type="button"
                    key={operador.id}
                    aria-pressed={id === operador.id}
                    className={id === operador.id ? "selecionado" : ""}
                    onClick={() => {
                      setId(operador.id);
                      setNome(operador.nome);
                      setPerfil(operador.perfil);
                      setAreaId(operador.areaId ?? null);
                      setAtivo(operador.ativo);
                      setNovoPin("");
                    }}
                  >
                    <strong>{operador.nome}</strong>
                    <span>
                      {operador.perfil}
                      {areaDoOperador ? ` · ${areaDoOperador}` : ""}
                      {operador.ativo ? "" : " · Inativo"}
                    </span>
                  </button>
                );
              })}
              {!operadores.length && <p>Nenhum operador cadastrado.</p>}
            </div>
          </section>

          <section className="lista-operadores" aria-labelledby="titulo-areas">
            <div className="cabecalho-lista-operadores">
              <h2 id="titulo-areas">Áreas da equipe</h2>
            </div>
            <form
              style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}
              onSubmit={async (evento) => {
                evento.preventDefault();
                if (salvandoArea || !novaArea.trim()) return;
                setSalvandoArea(true);
                try {
                  const resultado = await criarAreaEquipeAction(novaArea);
                  if (resultado.sucesso) {
                    setNovaArea("");
                    setAviso(`Área "${resultado.area.nome}" adicionada.`);
                    await carregar();
                  } else {
                    setAviso(resultado.erro);
                  }
                } catch {
                  setAviso("Não foi possível criar a área agora.");
                } finally {
                  setSalvandoArea(false);
                }
              }}
            >
              <input
                value={novaArea}
                maxLength={60}
                placeholder="Ex.: Salão Externo, Bar..."
                aria-label="Nome da nova área"
                onChange={(evento) => setNovaArea(evento.target.value)}
                disabled={salvandoArea}
                style={{ flex: 1 }}
              />
              <button type="submit" disabled={salvandoArea || !novaArea.trim()}>
                {salvandoArea ? "Salvando…" : "Adicionar"}
              </button>
            </form>
            <div style={{ display: "grid", gap: "0.4rem" }}>
              {areas.map((area) => (
                <div
                  key={area.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.45rem 0.7rem",
                    border: "1px solid #e5dcc8",
                    borderRadius: "8px",
                    background: "#fffdf8",
                  }}
                >
                  <span>{area.nome}</span>
                  <button
                    type="button"
                    disabled={salvandoArea}
                    onClick={async () => {
                      setSalvandoArea(true);
                      try {
                        const resultado = await excluirAreaEquipeAction(area.id);
                        if (resultado.sucesso) {
                          if (areaId === area.id) setAreaId(null);
                          setAviso(`Área "${area.nome}" removida.`);
                          await carregar();
                        } else {
                          setAviso(resultado.erro);
                        }
                      } catch {
                        setAviso("Não foi possível remover a área agora.");
                      } finally {
                        setSalvandoArea(false);
                      }
                    }}
                  >
                    Apagar
                  </button>
                </div>
              ))}
              {!areas.length && <p>Nenhuma área cadastrada.</p>}
            </div>
          </section>
        </div>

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
                areaId,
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
            <div className="perfis-operador" role="group" aria-label="Área do operador">
              <button
                type="button"
                aria-pressed={areaId === null}
                className={areaId === null ? "selecionado" : ""}
                onClick={() => setAreaId(null)}
              >
                Sem área
              </button>
              {areas.map((area) => (
                <button
                  type="button"
                  key={area.id}
                  aria-pressed={areaId === area.id}
                  className={areaId === area.id ? "selecionado" : ""}
                  onClick={() => setAreaId(area.id)}
                >
                  {area.nome}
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