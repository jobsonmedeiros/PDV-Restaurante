import Link from "next/link";
import {
  CircleHelp,
  LayoutGrid,
  Wallet,
  ClipboardList,
  PackageSearch,
  Users,
  CloudCheck,
  ShieldCheck,
} from "lucide-react";

const cardStyle: React.CSSProperties = {
  background: "#fffdf8",
  border: "1px solid #e5dcc8",
  borderRadius: "14px",
  padding: "1.1rem 1.2rem",
  display: "grid",
  gap: "0.55rem",
  alignContent: "start",
};

const tituloCardStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.55rem",
  fontSize: "1.02rem",
  fontWeight: 700,
  color: "#1f1c17",
  margin: 0,
};

const listaStyle: React.CSSProperties = {
  margin: 0,
  paddingLeft: 0,
  listStyle: "none",
  display: "grid",
  gap: "0.35rem",
  color: "#3d3629",
  lineHeight: 1.45,
  fontSize: "0.94rem",
};

export default function AjudaPage() {
  return (
    <main style={{ padding: "1.5rem", maxWidth: "1100px", margin: "0 auto", display: "grid", gap: "1.2rem" }}>
      <header style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <span
          style={{
            width: "42px",
            height: "42px",
            borderRadius: "12px",
            background: "#f3ead4",
            color: "#7c5c1e",
            display: "grid",
            placeItems: "center",
          }}
        >
          <CircleHelp size={22} strokeWidth={1.8} />
        </span>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.45rem", color: "#1f1c17" }}>Guia rápido do PDV</h1>
          <p style={{ margin: "0.15rem 0 0", color: "#6a604e", fontSize: "0.94rem" }}>
            Resumo prático do dia a dia do Restaurante do Chef.
          </p>
        </div>
      </header>

      <section
        style={{
          background: "#fdf6e3",
          border: "1px solid #d9c08a",
          borderRadius: "14px",
          padding: "1rem 1.2rem",
          color: "#4a3812",
          lineHeight: 1.5,
          fontSize: "0.95rem",
        }}
      >
        <strong style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", verticalAlign: "-3px" }}>
          <ShieldCheck size={18} /> Regra de ouro:
        </strong>{" "}
        registre <strong>vendas apenas no computador do Bessa</strong>. Na versão online (nuvem),
        use somente <strong>Relatórios</strong>, <strong>Estoque</strong>, <strong>Consumo</strong> e{" "}
        <strong>Operadores</strong> para acompanhar e gerenciar de longe.
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: "1rem",
        }}
      >
        <section style={cardStyle}>
          <h2 style={tituloCardStyle}>
            <LayoutGrid size={19} color="#7c5c1e" /> Frente de caixa
          </h2>
          <ul style={listaStyle}>
            <li>Monte o pedido e escolha a forma de pagamento (Dinheiro, Pix, Débito ou Crédito).</li>
            <li>No pagamento em dinheiro ou misto, informe o valor recebido para conferir o troco automático.</li>
            <li>Use <strong>Dividir</strong> quando a conta for repartida entre mais de uma pessoa.</li>
            <li>Para cancelar item lançado por outro colaborador, peça o <strong>PIN de um gerente</strong>.</li>
          </ul>
          <Link href="/pdv" style={{ color: "#7c5c1e", fontWeight: 600, fontSize: "0.9rem" }}>
            Ir para Frente de caixa →
          </Link>
        </section>

        <section style={cardStyle}>
          <h2 style={tituloCardStyle}>
            <Wallet size={19} color="#7c5c1e" /> Turno e gaveta
          </h2>
          <ul style={listaStyle}>
            <li>Abra o turno com o fundo de troco inicial da gaveta.</li>
            <li>Registre <strong>Reforço</strong> quando colocar mais dinheiro e <strong>Sangria</strong> ao retirar.</li>
            <li>No fechamento, confira o valor contado contra o saldo esperado do sistema.</li>
          </ul>
          <Link href="/caixa" style={{ color: "#7c5c1e", fontWeight: 600, fontSize: "0.9rem" }}>
            Ir para Turno e gaveta →
          </Link>
        </section>

        <section style={cardStyle}>
          <h2 style={tituloCardStyle}>
            <ClipboardList size={19} color="#7c5c1e" /> Consumo da equipe
          </h2>
          <ul style={listaStyle}>
            <li>O <strong>almoço</strong> da equipe é cortesia e não precisa ser lançado.</li>
            <li>Lance extras (cerveja, picolé, refrigerante, etc.) com o percentual de desconto acordado.</li>
            <li>O acerto mensal fica separado do caixa dos clientes (desconto em salário, Pix ou dinheiro).</li>
          </ul>
          <Link href="/consumo" style={{ color: "#7c5c1e", fontWeight: 600, fontSize: "0.9rem" }}>
            Ir para Consumo →
          </Link>
        </section>

        <section style={cardStyle}>
          <h2 style={tituloCardStyle}>
            <PackageSearch size={19} color="#7c5c1e" /> Estoque
          </h2>
          <ul style={listaStyle}>
            <li>Use <strong>Entrada</strong> ao receber mercadoria e <strong>Ajuste</strong> ao corrigir contagem.</li>
            <li>Mesmo com estoque zerado, o sistema não trava a venda no horário de pico.</li>
          </ul>
          <Link href="/estoque" style={{ color: "#7c5c1e", fontWeight: 600, fontSize: "0.9rem" }}>
            Ir para Estoque →
          </Link>
        </section>

        <section style={cardStyle}>
          <h2 style={tituloCardStyle}>
            <Users size={19} color="#7c5c1e" /> Cadastros, equipe e áreas
          </h2>
          <ul style={listaStyle}>
            <li>Em <strong>Produtos e categorias</strong> você cria, edita e apaga itens do cardápio.</li>
            <li>Em <strong>Equipe</strong> você cadastra operadores, troca PINs e organiza as <strong>Áreas da equipe</strong> (Salão Externo, Bar, Salão Climatizado, Bufê, Caixa, Cozinha).</li>
            <li>Para afastar alguém sem perder o histórico de vendas, desmarque a opção <strong>Ativo</strong>.</li>
          </ul>
          <Link href="/operadores" style={{ color: "#7c5c1e", fontWeight: 600, fontSize: "0.9rem" }}>
            Ir para Equipe e operadores →
          </Link>
        </section>

        <section style={cardStyle}>
          <h2 style={tituloCardStyle}>
            <CloudCheck size={19} color="#7c5c1e" /> Sincronização e PIN
          </h2>
          <ul style={listaStyle}>
            <li><strong>Online / Sincronizado</strong> significa que vendas e lançamentos já chegaram à nuvem.</li>
            <li>Se aparecerem itens pendentes, aguarde a internet estabilizar que o envio acontece automaticamente.</li>
            <li>Se o PIN for digitado errado várias vezes seguidas, o acesso pausa por <strong>1 minuto</strong> por segurança.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}