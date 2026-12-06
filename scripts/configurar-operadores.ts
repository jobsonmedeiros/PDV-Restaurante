import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "../src/prisma/db";
import { pinSeguro } from "../src/domain/services/PoliticaPin";
try {
  await db.transaction(async transacao => {
    // Credenciais nunca têm valores padrão.
    const nomeGerente = (process.env.PDV_NOME_GERENTE || "Gerente").trim();
    const novoPin = process.env.PDV_PIN_GERENTE || "";
    if (!pinSeguro(novoPin)) throw new Error("Defina PDV_PIN_GERENTE com 4 a 8 dígitos.");
    const usuarios = await transacao.orm.public.Usuario.all();
    for (const usuario of usuarios) {
      if (usuario.nome !== nomeGerente && await bcrypt.compare(novoPin, usuario.pinHash)) throw new Error("Escolha outro PIN. Ele já está em uso.");
    }
    const gerente = usuarios.find(usuario => usuario.nome === nomeGerente);
    const pinHash = await bcrypt.hash(novoPin, 12);
    if (gerente) {
      await transacao.orm.public.Usuario.where({ id: gerente.id }).update({ pinHash, perfil: "GERENTE", ativo: true });
      await transacao.orm.public.SessaoAcesso.where({ usuarioId: gerente.id }).deleteAll();
    } else await transacao.orm.public.Usuario.create({ nome: nomeGerente, perfil: "GERENTE", pinHash, ativo: true });

  });
  console.log("Configuração concluída. Entre com o PIN escolhido e cadastre os demais operadores pelo menu Operadores.");
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : "Falha ao configurar."); process.exitCode = 1;
} finally { delete process.env.PDV_PIN_GERENTE; await db.close(); }
