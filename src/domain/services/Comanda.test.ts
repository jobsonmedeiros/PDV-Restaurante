import { test } from "node:test";
import assert from "node:assert/strict";
import { Comanda } from "../entities/Comanda";
import { Produto } from "../entities/Produto";
import { RemoverItemComandaUseCase } from "@/application/use-cases/RemoverItemComandaUseCase";
const produto = new Produto({ id: 1, nome: "Carne Extra (2 pedaços)", categoriaId: 1, precoCentavos: 800 });
function criarComanda() { return new Comanda(1, "261203-0001", 1, "Responsável", [{ id: "item", produto, quantidade: 1, inseridoPorId: 1, inseridoPorNome: "Autor" }]); }
test("autor remove seu item sem solicitar PIN", async () => {
  const comanda = criarComanda(); let validacoes = 0;
  const caso = new RemoverItemComandaUseCase({ validarPin: () => { validacoes++; return false; } });
  assert.equal((await caso.executar({ comanda, itemId: "item", usuarioSolicitanteId: 1 })).sucesso, true);
  assert.equal(validacoes, 0); assert.equal(comanda.listarItens().length, 0);
});
test("outro autor precisa informar um PIN válido", async () => {
  const comanda = criarComanda(); const caso = new RemoverItemComandaUseCase({ validarPin: pin => pin === "pin-gerente" });
  assert.equal((await caso.executar({ comanda, itemId: "item", usuarioSolicitanteId: 2 })).exigeAutorizacao, true);
  assert.equal((await caso.executar({ comanda, itemId: "item", usuarioSolicitanteId: 2, pinGerenteFornecido: "incorreto" })).sucesso, false);
  assert.equal(comanda.listarItens().length, 1);
  assert.equal((await caso.executar({ comanda, itemId: "item", usuarioSolicitanteId: 2, pinGerenteFornecido: "pin-gerente" })).sucesso, true);
});
test("quantidades inválidas não alteram a comanda nem agrupam preços históricos distintos", () => {
  const comanda = criarComanda();
  for (const quantidade of [-1, 0, 1.5, NaN]) assert.throws(() => comanda.adicionarOuIncrementarItem({ ...comanda.listarItens()[0], quantidade }));
  comanda.adicionarOuIncrementarItem({ ...comanda.listarItens()[0], id: "novo", produto: new Produto({ id: 1, nome: produto.nome, categoriaId: 1, precoCentavos: 900 }) });
  assert.equal(comanda.listarItens().length, 2); assert.equal(comanda.calcularTotalCentavos(), 1700);
});

test("repetir produto aumenta a quantidade e o agrupamento preserva autoria e preços", () => {
  const comanda = criarComanda();
  const original = comanda.listarItens()[0];
  comanda.adicionarOuIncrementarItem({ ...original, id: "repetido", quantidade: 1 });
  comanda.adicionarOuIncrementarItem({ ...original, id: "terceiro", quantidade: 1 });
  assert.equal(comanda.listarItens().length, 1);
  assert.equal(comanda.listarItensAgrupados()[0].quantidade, 3);
  assert.equal(comanda.listarItensAgrupados()[0].subtotalCentavos, 2400);
  comanda.adicionarItem({ ...original, id: "antigo", quantidade: 1 });
  comanda.adicionarItem({ ...original, id: "colega", quantidade: 1, inseridoPorId: 2 });
  comanda.adicionarItem({ ...original, id: "outro-preco", quantidade: 1,
    produto: new Produto({ id: 1, nome: produto.nome, categoriaId: 1, precoCentavos: 900 }) });
  const grupos = comanda.listarItensAgrupados();
  assert.equal(grupos.length, 3);
  assert.equal(grupos[0].quantidade, 4);
  assert.equal(grupos[0].itemRemocao.id, "antigo");
  assert.equal(grupos.reduce((total, g) => total + g.subtotalCentavos, 0), comanda.calcularTotalCentavos());
  assert.equal(comanda.listarItens().length, 4);
});
