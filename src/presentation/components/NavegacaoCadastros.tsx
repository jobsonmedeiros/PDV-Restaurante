"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Package, Users } from "lucide-react";
import { obterSessaoAtualAction } from "@/actions/autenticacao";

export function NavegacaoCadastros() {
  const caminho = usePathname();
  const [gerente, setGerente] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativa = true;
    obterSessaoAtualAction()
      .then((sessao) => {
        if (ativa) setGerente(sessao?.perfil === "GERENTE");
      })
      .catch(() => {
        if (ativa) setErro("Não foi possível verificar o acesso à gestão da equipe.");
      });

    return () => {
      ativa = false;
    };
  }, []);

  return (
    <div className="navegacao-cadastros">
      <nav className="abas-cadastros" aria-label="Seções de cadastros">
        <Link
          href="/produtos"
          aria-current={caminho === "/produtos" ? "page" : undefined}
        >
          <Package size={18} aria-hidden="true" />
          Produtos e categorias
        </Link>
        {gerente && (
          <Link
            href="/operadores"
            aria-current={caminho === "/operadores" ? "page" : undefined}
          >
            <Users size={18} aria-hidden="true" />
            Equipe
          </Link>
        )}
      </nav>
      {erro && <p className="aviso-cadastros" role="alert">{erro}</p>}
    </div>
  );
}
