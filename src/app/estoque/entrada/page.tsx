import { redirect } from "next/navigation";
import { obterSessao } from "@/infrastructure/security/sessao";
import { EntradaEstoque } from "@/presentation/components/estoque/EntradaEstoque";

export default async function PaginaEntradaEstoque() {
  const sessao = await obterSessao();
  if (!sessao || (sessao.perfil !== "CAIXA" && sessao.perfil !== "GERENTE")) redirect("/login");
  return <EntradaEstoque />;
}
