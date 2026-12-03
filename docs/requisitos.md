# PDV do Restaurante Bessa — Especificação de Requisitos

Elicitação, requisitos e arquitetura | Versão 2.1 (Unificada) | Dezembro de 2026

---

## 1. Elicitação e Escopo

**Fonte:** Especificação inicial + regras operacionais atualizadas com o solicitante.
**Stack:** Next.js 16 (App Router + Server Actions), React 19, TypeScript, Tailwind CSS, Prisma ORM 8 e PostgreSQL local em PC Windows 10/11.
**Arquitetura:** Clean Architecture estrita em 4 camadas (`src/domain`, `src/application`, `src/infrastructure`, `src/presentation` e `src/app`).

### Fluxo Operacional
O restaurante serve almoço regional self-service **sem balança** (cliente se serve no bufê, pega até duas porções de carne incluídas e se senta) além de bebidas, sucos, sobremesas, bomboniere e carnes extras (sempre 2 pedaços por extra).

1. **Abertura de Turno:** O caixa abre o turno informando o fundo de troco e definindo os itens disponíveis e indisponíveis do dia (com foco nos sabores de sucos).
2. **Modos de Atendimento (Configurado pelo Gerente):**
   * **Fase Inicial — Comanda de Papel:** Os pedidos são anotados na comanda física no salão; ao passar no caixa, o operador digita o número da comanda, seleciona os itens consumidos no sistema e realiza o fechamento.
   * **Fase Integrada — Pedidos Direto do Salão:** O garçom ou atendente abre a comanda no dispositivo informando mesa e responsável e lança os itens em tempo real.
3. **Acompanhamento Compartilhado:** Caixa, garçons, bufê e cozinha acompanham a mesma tela atualizada automaticamente na rede local (Wi-Fi) sem etapa manual de envio.
4. **Conferência, Pagamento Misto e Troco:** O responsável paga ao final (podendo combinar Dinheiro, Pix, Débito e Crédito com confirmação manual do caixa). Para dinheiro, o operador registra cada entrada (`Recebi`) e saída (`Devolvi`) de cédulas de forma editável.

---

## 2. Requisitos Funcionais

**RF01 — Autenticação e Perfis:** Contas individuais e permissões para `GERENTE`, `CAIXA`, `GARCOM`, `COZINHA` e `BUFE`. A tela de PDV exige identificação prévia do operador antes de liberar ações. Somente perfis autorizados alteram dados, com validação no servidor.

**RF02 — Áreas e Mesas Validáveis:** Cadastrar áreas (padrão `"Salão Principal"`) e configurar o total de mesas físicas ativas (`1..N`, editável apenas pelo `GERENTE`). Impedir vinculação a mesas inexistentes, permitindo vendas sem mesa (`Balcão` / `Viagem`).

**RF03 — Abertura de Comanda e Código Diário:** Abrir comanda informando mesa e nome do responsável (com botão de microfone via Web Speech API opcional e fallback para digitação padrão). Gerar código único atômico no formato `AAMMDD-NNNN` (ex: `261205-0001`), reiniciando a sequência por dia local.

**RF04 — Lançamento e Permissão de Remoção de Itens:** Cada lançamento guarda `inseridoPorId`, `inseridoPorNome`, data, hora, produto, quantidade, preço unitário histórico e observações. **Regra de remoção:** o próprio autor do lançamento remove/altera livremente; remover item lançado por **outro colaborador** exige PIN do `GERENTE` e grava log de auditoria.

**RF05 — Tela Compartilhada da Cozinha e Salão:** Mostrar comandas abertas por mesa, nome e número. Usar colunas resumidas `A` (Almoço), `SC` (Suco com sabor, ex: `2SC-Acerola`), `SB` (Sobremesa) e `BP` (Bebida Pronta, expansível ao clicar). A cozinha consulta `SC` e `SB` diretamente nesse fluxo, sem etapa de envio.

**RF06 — Histórico e Notificações:** Exibir feed de inclusões, alterações e cancelamentos com item, quantidade, comanda, mesa, responsável, horário e autor, destacando visualmente cancelamentos de `SC` e `SB` para a cozinha.

**RF07 — Controle de Entrega na Mesa:** Registrar quando o item chega à mesa (autor, horário e quantidade). Uma entrega parcial mantém o restante com status pendente.

**RF08 — Bufê e Carne Extra (2 Pedaços):** Localizar comanda aberta por nome, mesa ou número. Segunda ida ao bufê gera novo almoço integral. **Carne extra** é cobrada sempre por porção fixa de **2 pedaços adicionais** (sem uso de balança).

**RF09 — Catálogo Dinâmico:** Gerenciar categorias (incluindo criação dinâmica na operação, como `Bomboniere`) e produtos (nome, categoria, código rápido numérico, preço individualizado em centavos, disponibilidade diária e status ativo). Preservar nome e preço históricos nos lançamentos já realizados.

**RF10 — Disponibilidade Diária:** Na abertura do caixa e durante o turno, permitir marcar itens como indisponíveis (`disponivel = false`); itens indisponíveis somem imediatamente das telas de lançamento.
**RF11 — Bloqueio de Pendências no Fechamento:** No modo integrado do salão, verificar se existem itens pendentes de entrega antes de concluir o pagamento. Se houver, bloquear o fechamento para o caixa marcar como entregue ou cancelar mediante PIN de `GERENTE`.

**RF12 — Pagamento Misto e Validação de Comanda:** Receber `DINHEIRO`, `PIX`, `CRÉDITO` e `DÉBITO` com caixa aberto, permitindo pagamento misto na mesma conta com confirmação manual pelo caixa. **Bloqueio obrigatório:** impedir finalização caso não haja identificação válida (ex.: `Nº da Comanda de Papel` vazio no modo papel) ou se o valor pago for menor que o total.

**RF13 — Controle de Troco Editável (Recebi / Devolvi):** Para pagamentos em dinheiro, disponibilizar botões dedicados **Recebi** e **Devolvi** com histórico editável das cédulas movimentadas (ex.: `+60 Recebi`, `-15 Devolvi`, `+10 Recebi`). Calcular o saldo líquido em mãos, o troco exato (`max(0, Saldo_Liquido - Total_Dinheiro)`) e imprimir a sequência no recibo interno.

**RF14 — Venda Avulsa no Balcão:** Registrar venda avulsa sem vínculo com mesa (ex.: bombom ou picolé), gerando numeração própria (`AAMMDD-NNNN`).

**RF15 — Gestão de Turno de Caixa:** Abrir turno com fundo inicial em dinheiro. Registrar reforço e sangria com motivo obrigatório (limitada ao saldo em espécie). Fechar turno com contagem física e conferência dos meios, exibindo sobra ou falta.

**RF16 — Recibo Térmico e Devoluções:** Gerar recibo interno formatado para impressora térmica 58mm/80mm (`@media print` + `window.print()`), exibindo a sequência de notas (`Recebi`/`Devolvi`) e permitindo reimpressão. Exigir PIN de `GERENTE` e motivo para cancelar/devolver venda já paga.

**RF17 — Relatórios Gerenciais:** Exibir resumo diário e por período com faturamento, quantidade de pedidos, ticket médio, totais por forma de pagamento, ranking de produtos e cancelamentos/devoluções.

**RF18 — Chave de Modo de Operação (Exclusivo Gerente):** Alternar entre **Comanda de Papel (Digitação no Caixa)** e **Pedidos Direto do Salão** exclusivamente mediante PIN do `GERENTE`. Nunca usar os termos "Online" ou "Offline" na interface.

---

## 3. Regras de Negócio (RN)

* **RN01:** Toda comanda exige identificação válida no fechamento (`Nº da Comanda de Papel` no modo papel, ou `Mesa`/`Responsável` no modo salão). Pagamentos mistos compõem a mesma quitação.
* **RN02:** Duas aberturas simultâneas recebem códigos sequenciais distintos (`AAMMDD-NNNN`) em transação atômica usando o horário local do Windows.
* **RN03:** Self-service sem balança: o almoço inclui até 2 porções de carne. Cada porção de carne extra equivale sempre a **2 pedaços adicionais**. Segunda ida ao bufê gera novo almoço integral.
* **RN04:** Categorias dinâmicas (ex.: `Bomboniere`) e produtos possuem preços individualizados em centavos, preservando valores históricos em vendas já lançadas.
* **RN05:** `Dinheiro esperado = fundo inicial + vendas líquidas em dinheiro + reforços − sangrias − devoluções em dinheiro`. A sangria é limitada ao saldo atual em espécie.
* **RN06:** Preservar histórico imutável de autoria, preços, alterações, entregas e cancelamentos. Itens indisponíveis somem imediatamente das telas de lançamento.
* **RN07:** Modos de operação (`COMANDA_PAPEL` vs. `PEDIDOS_SALAO`) são alterados apenas pelo `GERENTE` via PIN.
* **RN08:** Remoção de itens: o autor remove livremente seu próprio lançamento; item lançado por outro usuário exige PIN do `GERENTE` e grava log de auditoria.
* **RN09:** Total de mesas físicas (`1..N`) editável apenas pelo `GERENTE`, bloqueando seleção de mesas inexistentes.

---

## 4. Requisitos Não Funcionais e Diretrizes Técnicas (RNF)

* **RNF01 (Arquitetura):** Clean Architecture em 4 camadas (`src/domain`, `src/application`, `src/infrastructure`, `src/presentation` e `src/app`). Código, entidades, colunas e variáveis escritos em **Português (pt-BR)**.
* **RNF02 (Sincronização):** Tela compartilhada atualizada via *polling* automático a cada **3 segundos** na rede local.
* **RNF03 (Operação Local):** Funciona sem internet enquanto o servidor Windows e o roteador Wi-Fi local estiverem ativos (sem dependências de CDN externa).
* **RNF04 (UI e Desempenho Windows):** Botões grandes para toque, textos base `>= 16px`, valores e mesas `>= 20px`. **Proibido** usar `window.alert()`, `window.prompt()` ou `<select>` nativos em áreas de ação rápida (usar modais React próprios e botões clicáveis para evitar travamentos no Chrome/Windows).
* **RNF05 (Integridade Financeira):** Armazenar valores monetários em **números inteiros em centavos** (`Int` no PostgreSQL). Finalização idempotente bloqueando cliques duplos.
* **RNF06 (Segurança):** Senhas e PINs criptografados com hash (`bcrypt`) e validados no servidor.
* **RNF07 / RNF08 (Windows e Backup):** PostgreSQL como serviço automático do Windows, script `.bat` para iniciar o servidor e abrir o navegador, e script `.bat` agendado de backup diário via `pg_dump`.
