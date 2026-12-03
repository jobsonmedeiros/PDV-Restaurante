import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/prisma/db";

export async function GET() {
  try {
    // 1. Configuração inicial do restaurante (id = 1)
    const configExistente = await db.orm.public.ConfiguracaoRestaurante.where({ id: 1 }).first();
    if (!configExistente) {
      await db.orm.public.ConfiguracaoRestaurante.create({
        id: 1,
        modoOperacao: "COMANDA_PAPEL",
        totalMesas: 15,
      });
    }

    // 2. Mesas físicas de 1 a 15
    for (let numero = 1; numero <= 15; numero++) {
      const mesaExistente = await db.orm.public.Mesa.where({ numero }).first();
      if (!mesaExistente) {
        await db.orm.public.Mesa.create({ numero, ativa: true });
      }
    }

    // 3. Operadores padrão com PIN criptografado
    const usuariosPadrao = [
      { nome: "Gerente", perfil: "GERENTE" as const, pin: "1234" },
      { nome: "Caixa Principal", perfil: "CAIXA" as const, pin: "1111" },
      { nome: "Garçom João", perfil: "GARCOM" as const, pin: "2222" },
      { nome: "Cozinha", perfil: "COZINHA" as const, pin: "3333" },
      { nome: "Bufê", perfil: "BUFE" as const, pin: "4444" },
    ];

    for (const u of usuariosPadrao) {
      const existente = await db.orm.public.Usuario.where({ nome: u.nome }).first();
      if (!existente) {
        const pinHash = await bcrypt.hash(u.pin, 10);
        await db.orm.public.Usuario.create({
          nome: u.nome,
          perfil: u.perfil,
          pinHash,
          ativo: true,
        });
      }
    }
    // 4. Categorias iniciais
    const categoriasPadrao = [
      { nome: "Refeições", ordem: 1 },
      { nome: "Carnes Extras", ordem: 2 },
      { nome: "Bebidas", ordem: 3 },
      { nome: "Sobremesas", ordem: 4 },
      { nome: "Bomboniere", ordem: 5 },
    ];

    const mapaCategorias: Record<string, number> = {};
    for (const cat of categoriasPadrao) {
      let registro = await db.orm.public.CategoriaProduto.where({ nome: cat.nome }).first();
      if (!registro) {
        registro = await db.orm.public.CategoriaProduto.create({
          nome: cat.nome,
          ordem: cat.ordem,
          ativa: true,
        });
      }
      mapaCategorias[cat.nome] = registro.id;
    }

    // 5. Produtos iniciais (valores em centavos)
    const produtosPadrao = [
      { nome: "Almoço", categoria: "Refeições", codigoRapido: "ALM", precoCentavos: 2300 },
      { nome: "Quentinha P", categoria: "Refeições", codigoRapido: "QTP", precoCentavos: 1800 },
      { nome: "Quentinha M", categoria: "Refeições", codigoRapido: "QTM", precoCentavos: 2200 },
      { nome: "Quentinha G", categoria: "Refeições", codigoRapido: "QTG", precoCentavos: 2600 },
      { nome: "Carne Extra (2 ped.)", categoria: "Carnes Extras", codigoRapido: "CRN", precoCentavos: 800 },
      { nome: "Refrigerante Lata", categoria: "Bebidas", codigoRapido: "REF", precoCentavos: 600 },
      { nome: "Pudim", categoria: "Sobremesas", codigoRapido: "PUD", precoCentavos: 700 },
      { nome: "Bombom Sortido", categoria: "Bomboniere", codigoRapido: "BOM", precoCentavos: 250 },
    ];

    for (const prod of produtosPadrao) {
      const existente = await db.orm.public.Produto.where({ codigoRapido: prod.codigoRapido }).first();
      if (!existente) {
        await db.orm.public.Produto.create({
          nome: prod.nome,
          categoriaId: mapaCategorias[prod.categoria],
          codigoRapido: prod.codigoRapido,
          precoCentavos: prod.precoCentavos,
          disponivel: true,
          ativo: true,
        });
      }
    }

    return NextResponse.json({
      sucesso: true,
      mensagem: "Banco de dados inicializado com sucesso!",
    });
  } catch (erro: unknown) {
    const detalhe = erro instanceof Error ? erro.message : "Erro desconhecido";
    return NextResponse.json({ sucesso: false, erro: detalhe }, { status: 500 });
  }
}
