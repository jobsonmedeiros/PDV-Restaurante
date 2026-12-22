import { redirect } from "next/navigation";
import { obterSessao } from "@/infrastructure/security/sessao";
import { ConsultaEstoque } from "@/presentation/components/estoque/ConsultaEstoque";

export default async function PaginaEstoque() {
  const sessao = await obterSessao();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) redirect("/login");
  return <ConsultaEstoque />;
}
