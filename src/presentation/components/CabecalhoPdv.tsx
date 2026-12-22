"use client";
import { useState } from "react";
import { Settings2, ChevronDown, ClipboardList, CircleCheck } from "lucide-react";
import { StatusSincronizacao } from "./StatusSincronizacao";
interface Propriedades { operador: string; modoSalao: boolean; totalMesas: number; aoAlterarModo: () => void; aoSalvarMesas: (total: number) => void }
export function CabecalhoPdv({ operador, modoSalao, totalMesas, aoAlterarModo, aoSalvarMesas }: Propriedades) {
  const [configuracoesAbertas, setConfiguracoesAbertas] = useState(false);
  const [novoTotal, setNovoTotal] = useState<string | null>(null);
  return <header className="cabecalho-pagina">
    <div><span className="sobretitulo">OPERAÇÃO DO RESTAURANTE</span><h1>Frente de caixa</h1><p>Olá, {operador}. Vamos cuidar do próximo pedido?</p></div>
    <div className="acoes-cabecalho"><span className="operador-pdv" title={operador}>Operador: {operador}</span><span className="indicador-modo"><ClipboardList size={17} />{modoSalao ? "Pedidos Direto do Salão" : "Comanda de Papel"}</span><StatusSincronizacao compacto />
      <div className="configuracoes-pdv"><button className="botao-suave" aria-expanded={configuracoesAbertas} onClick={() => setConfiguracoesAbertas(!configuracoesAbertas)}><Settings2 size={18} /><span>Configurações</span><ChevronDown size={15} /></button>
      {configuracoesAbertas && <div className="painel-configuracoes superficie"><strong>Configurações do restaurante</strong><p>Alterações autorizadas com o PIN do gerente.</p><button className="botao-suave" onClick={aoAlterarModo}>Alterar modo de operação</button><label htmlFor="total-mesas">Total de mesas</label><div className="linha-campo"><input id="total-mesas" type="number" min={1} max={500} value={novoTotal ?? String(totalMesas)} onChange={evento => setNovoTotal(evento.target.value)} /><button className="botao-primario" onClick={() => aoSalvarMesas(Number(novoTotal ?? totalMesas))}><CircleCheck size={18} />Salvar</button></div></div>}
      </div>
    </div>
  </header>;
}
