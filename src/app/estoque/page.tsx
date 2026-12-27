import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { obterSessao } from "@/infrastructure/security/sessao";
import { ConsultaEstoque } from "@/presentation/components/estoque/ConsultaEstoque";

async function ConteudoEstoque() {
  await connection();
  const sessao = await obterSessao();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) redirect("/login");
  return <ConsultaEstoque />;
}

export default function PaginaEstoque() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Carregando estoque...</div>}>
      <ConteudoEstoque />
    </Suspense>
  );
}