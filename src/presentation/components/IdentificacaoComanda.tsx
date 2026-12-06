"use client";
import { useState } from "react";
import { MapPin, ChevronDown } from "lucide-react";
interface Propriedades {
  bloqueado: boolean; numero: string; aoAlterarNumero: (valor: string) => void;
  mesa: number | null; aoAlterarMesa: (mesa: number | null) => void; mesas: number[];
  vendaBalcao: boolean; aoAlterarVendaBalcao: (balcao: boolean) => void;
}
export function IdentificacaoComanda({ bloqueado, numero, aoAlterarNumero, mesa, aoAlterarMesa, mesas, vendaBalcao, aoAlterarVendaBalcao }: Propriedades) {
  const [mesasAbertas, setMesasAbertas] = useState(false);
  const [buscaMesa, setBuscaMesa] = useState("");
  const mesasVisiveis = mesas.filter(numero => String(numero).includes(buscaMesa));
  return <div className="identificacao-comanda">
    <style>{`
      @media screen and (min-width:961px) {
        .pagina-pdv .identificacao-comanda { grid-template-columns:max-content minmax(0,1fr); align-items:center; gap:10px; }
        .pagina-pdv .linha-identificacao { min-width:0; align-items:center; }
        .pagina-pdv .linha-identificacao label { display:flex; min-width:0; align-items:center; gap:5px; white-space:nowrap; }
        .pagina-pdv .linha-identificacao input { flex:1; width:auto; min-width:70px; margin-top:0; }
        .pagina-pdv .escolher-mesa { flex-shrink:0; }
        .pagina-pdv .identificacao-comanda>.lista-mesas { grid-column:1/-1; }
      }
    `}</style>
    <div className="tipo-venda-pdv" role="group" aria-label="Tipo de venda">
      <button type="button" disabled={bloqueado} aria-pressed={!vendaBalcao} onClick={() => aoAlterarVendaBalcao(false)}>Comanda de papel</button>
      <button type="button" disabled={bloqueado} aria-pressed={vendaBalcao} onClick={() => { aoAlterarVendaBalcao(true); setMesasAbertas(false); }}>Venda de balcão</button>
    </div>
    {vendaBalcao ? <p className="identificacao-balcao">Sem comanda ou mesa. Código gerado ao finalizar.</p> : <div className="linha-identificacao"><label htmlFor="numero-comanda">Número da comanda <span>*</span><input id="numero-comanda" disabled={bloqueado} placeholder="Nº da comanda" value={numero} onChange={evento => aoAlterarNumero(evento.target.value)} /></label><button type="button" disabled={bloqueado} className="escolher-mesa" aria-expanded={mesasAbertas} onClick={() => setMesasAbertas(!mesasAbertas)}><MapPin size={17} /><span>{mesa === null ? "Sem mesa" : "Mesa " + mesa}</span><ChevronDown size={15} /></button></div>}
    {!vendaBalcao && mesasAbertas && <div className="lista-mesas" role="group" aria-label="Selecione uma mesa opcional"><p>Vincular mesa (opcional)</p>{mesas.length > 12 && <input aria-label="Buscar número da mesa" inputMode="numeric" placeholder="Localizar mesa" value={buscaMesa} onChange={evento => setBuscaMesa(evento.target.value.replace(/\D/g, ""))} />}<button type="button" disabled={bloqueado} className={mesa === null ? "selecionada" : ""} onClick={() => { aoAlterarMesa(null); setMesasAbertas(false); }}>Sem mesa</button>{mesasVisiveis.map(numero => <button type="button" disabled={bloqueado} className={mesa === numero ? "selecionada" : ""} key={numero} onClick={() => { aoAlterarMesa(numero); setMesasAbertas(false); }}>{numero}</button>)}{!mesasVisiveis.length && <span className="sem-mesa-encontrada">Nenhuma mesa encontrada.</span>}</div>}
  </div>;
}
