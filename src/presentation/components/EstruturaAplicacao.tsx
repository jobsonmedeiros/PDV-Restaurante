"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UtensilsCrossed, LayoutGrid, Wallet, Package, PackageSearch, ClipboardList, Motorbike, ChartNoAxesCombined, CircleHelp, Power, ArrowUpRight } from "lucide-react";
import { obterSessaoAtualAction, encerrarSessaoAction, type SessaoOperador } from "@/actions/autenticacao";

const caminhos = [
  { destino: "/pdv", nome: "Frente de caixa", icone: LayoutGrid, caixa: true },
  { destino: "/caixa", nome: "Turno e gaveta", icone: Wallet, caixa: true },
  { destino: "/cadastros", nome: "Cadastros", icone: Package, caixa: true },
  { destino: "/estoque", nome: "Estoque", icone: PackageSearch, caixa: true },
  { destino: "/consumo", nome: "Consumo", icone: ClipboardList, caixa: true },
  { destino: "/entregas", nome: "Entregas", icone: Motorbike, caixa: true },
  { destino: "/relatorios", nome: "Relatórios", icone: ChartNoAxesCombined, caixa: true },
  { destino: "/ajuda", nome: "Ajuda", icone: CircleHelp, caixa: false },
];

export function EstruturaAplicacao({ children }: { children: React.ReactNode }) {
  const caminho = usePathname(); const router = useRouter();
  const [aviso, setAviso] = useState("");
  const [operador, setOperador] = useState<SessaoOperador | null>(null);
  const simples = caminho === "/login" || caminho === "/" || caminho === "/cardapio";
  const cadastroAtivo = caminho === "/produtos" || caminho === "/operadores";
  useEffect(() => {
    if (!simples) obterSessaoAtualAction().then(setOperador).catch(() => setOperador(null));
  }, [simples, caminho]);
  if (simples) return children;
  const podeCaixa = operador?.perfil === "GERENTE" || operador?.perfil === "CAIXA";
  return <div className="estrutura-aplicacao modo-pdv">
    <aside className="barra-lateral" aria-label="Navegação principal">
      <Link href="/pdv" className="marca-bessa" aria-label="Restaurante do Chef"><span className="marca-icone"><UtensilsCrossed size={25} strokeWidth={1.6} /></span><span><strong>Chef<span className="marca-ponto">.</span></strong><small>RESTAURANTE DO CHEF</small></span></Link>
      <div className="legenda-menu">SEU RESTAURANTE</div>
      <nav>{caminhos.filter(item => !item.caixa || podeCaixa).map(item => {
        const ativo = item.destino === "/cadastros" ? cadastroAtivo
          : item.destino === "/estoque" ? caminho.startsWith("/estoque")
            : caminho === item.destino;
        return <Link key={item.destino} href={item.destino} title={item.nome} aria-current={caminho === item.destino ? "page" : undefined} className={"atalho-menu " + (ativo ? "ativo" : "")}><item.icone size={21} strokeWidth={1.7} /><span>{item.nome}</span>{ativo && <span className="ponto-menu" />}</Link>;
      })}</nav>
      <button type="button" className="atalho-menu botao-sair" title="Sair da conta" aria-label="Sair da conta" onClick={async () => { if (sessionStorage.getItem("pdv-venda-pendente")) { setAviso("Verifique o fechamento pendente no caixa antes de encerrar a sessão."); router.push("/pdv"); return; } await encerrarSessaoAction(); router.push("/login"); }}><Power size={21} strokeWidth={1.8} /><span>Sair</span></button>
      <div className="rodape-menu"><div className="recado-menu"><span className="recado-simbolo">✳</span><strong>Bom atendimento,<br />do começo ao fim.</strong><p>Mais cuidado com cada pedido.</p><ArrowUpRight size={17} /></div>
        {operador && <div className="operador-menu"><span className="avatar-operador">{operador.nome.slice(0,1)}</span><span><strong>{operador.nome}</strong><small>{operador.perfil === "GERENTE" ? "Gerente" : operador.perfil === "CAIXA" ? "Caixa" : "Equipe do restaurante"}</small></span></div>}
      </div>
    </aside>
    <div className="conteudo-aplicacao">{aviso && <p role="status" className="aviso-pendente">{aviso}</p>}{children}</div>
  </div>;
}