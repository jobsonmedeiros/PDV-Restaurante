import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterSessao } from "@/infrastructure/security/sessao";
import { EntradaEstoque } from "@/presentation/components/estoque/EntradaEstoque";

async function ConteudoEntradaEstoque() {
  await connection();
  const sessao = await obterSessao();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) redirect("/login");
  return <EntradaEstoque />;
}

export default function PaginaEntradaEstoque() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Carregando entrada de estoque...</div>}>
      <ConteudoEntradaEstoque />
    </Suspense>
  );
}