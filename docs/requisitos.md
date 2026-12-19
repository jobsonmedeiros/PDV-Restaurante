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

**RF03 — Abertura de Comanda e Código Diário:** Abrir comanda de salão informando mesa e nome do responsável (com botão de microfone via Web Speech API opcional e fallback para digitação padrão). Pedidos abertos previamente no salão recebem código `S+AAMMDD-NNNN` ao serem abertos. Vendas de Comanda de Papel recebem código `S+AAMMDD-NNNN` somente ao finalizar o pagamento; vendas avulsas de balcão recebem `A+AAMMDD-NNNN` somente ao finalizar o pagamento. Cada prefixo (`A` e `S`) mantém sua sequência diária independente de `0001` a `9999`, gerada atomicamente no horário local.

**RF04 — Lançamento e Permissão de Remoção de Itens:** Cada lançamento guarda `inseridoPorId`, `inseridoPorNome`, data, hora, produto, quantidade, preço unitário histórico e observações. **Regra de remoção:** o próprio autor do lançamento remove/altera livremente; remover item lançado por **outro colaborador** exige PIN do `GERENTE` e grava log de auditoria.

**Pendências de turnos anteriores (RF04):** Comandas ainda abertas e sem pagamentos registrados podem ter itens cancelados mediante PIN do gerente, mesmo sem turno aberto. Preservar o turno original, os lançamentos e a autorização na auditoria. Uma comanda sem itens ativos pode ser encerrada como cancelada, também com PIN. Vendas pagas continuam sujeitas ao fluxo de devolução do RF16.

**RF05 — Tela Compartilhada da Cozinha e Salão:** Mostrar comandas abertas por mesa, nome e número. Usar colunas resumidas `A` (Almoço), `SC` (Suco com sabor, ex: `2SC-Acerola`), `SB` (Sobremesa) e `BP` (Bebida Pronta, expansível ao clicar). A cozinha consulta `SC` e `SB` diretamente nesse fluxo, sem etapa de envio.

**RF06 — Histórico e Notificações:** Exibir feed de inclusões, alterações e cancelamentos com item, quantidade, comanda, mesa, responsável, horário e autor, destacando visualmente cancelamentos de `SC` e `SB` para a cozinha.

**RF07 — Controle de Entrega na Mesa:** Registrar quando o item chega à mesa (autor, horário e quantidade). Uma entrega parcial mantém o restante com status pendente.

**RF08 — Bufê e Carne Extra (2 Pedaços):** Localizar comanda aberta por nome, mesa ou número. Segunda ida ao bufê gera novo almoço integral. **Carne extra** é cobrada sempre por porção fixa de **2 pedaços adicionais** (sem uso de balança).

**RF09 — Catálogo Dinâmico:** Gerenciar categorias (incluindo criação dinâmica na operação, como `Bomboniere`) e produtos (nome, categoria, código rápido numérico, preço individualizado em centavos, disponibilidade diária e status ativo). Preservar nome e preço históricos nos lançamentos já realizados.

**RF10 — Disponibilidade Diária:** Na abertura do caixa e durante o turno, permitir marcar itens como indisponíveis (`disponivel = false`); itens indisponíveis somem imediatamente das telas de lançamento.
**RF11 — Bloqueio de Pendências no Fechamento:** No modo integrado do salão, verificar se existem itens pendentes de entrega antes de concluir o pagamento. Se houver, bloquear o fechamento para o caixa marcar como entregue ou cancelar mediante PIN de `GERENTE`.

**RF12 — Pagamento Misto e Validação de Comanda:** Receber `DINHEIRO`, `PIX`, `CRÉDITO` e `DÉBITO` com caixa aberto, permitindo pagamento misto na mesma conta com confirmação manual pelo caixa. **Bloqueio obrigatório:** impedir finalização caso não haja identificação válida (ex.: `Nº da Comanda de Papel` vazio no modo papel) ou se o valor pago for menor que o total. A venda de balcão explicitamente selecionada usa a identificação automática prevista no RF14. Nos modos Balcão e Comanda de Papel, o código só é gravado junto com a venda finalizada; abandonar ou falhar o fechamento não registra comanda nem consome código.

**RF13 — Controle de Troco Editável (Recebi / Devolvi):** Para pagamentos em dinheiro, disponibilizar botões dedicados **Recebi** e **Devolvi** com histórico editável das cédulas movimentadas (ex.: `+60 Recebi`, `-15 Devolvi`, `+10 Recebi`). Calcular o saldo líquido em mãos, o troco exato (`max(0, Saldo_Liquido - Total_Dinheiro)`) e imprimir a sequência no recibo interno.

**Observação operacional do RF13:** Dinheiro e Pix/cartões ocupam áreas separadas, simultaneamente visíveis no computador. Sugerir composição do troco pendente e adicional opcional sem presumir estoque, arredondar centavos ou registrar movimentos automaticamente; clicar na sugestão somente preenche o campo. Moedas comuns: R$ 0,05, R$ 0,10, R$ 0,25, R$ 0,50 e R$ 1,00; R$ 0,01 permanece válido, mas é raro. Cédulas consideradas: R$ 2, R$ 5, R$ 10, R$ 20, R$ 50, R$ 100 e R$ 200. Recebi / Devolvi é o próprio registro do pagamento em dinheiro. Cada troca posterior gera nova movimentação; o cálculo deve descontar todo troco já entregue, sem apagar a sequência real. Valores como R$ 3 e R$ 30 são combinações de notas e/ou moedas. Exemplos completos e orientações ao caixa estão em [Operação segura — recebimento e troco](operacao-segura.md#recebimento-de-dinheiro-troca-de-notas-e-prevenção-de-erros).

**RF14 — Venda Avulsa no Balcão:** No PDV em Comanda de Papel, permitir selecionar explicitamente Venda de balcão para qualquer produto disponível, incluindo quentinhas, bebidas e bomboniere. Dispensar número de comanda de papel, mesa e nome do cliente; identificar automaticamente como Venda de balcão e gerar código próprio (`A+AAMMDD-NNNN`, por exemplo `A261207-0001`) somente ao concluir a venda. Exigir operador, turno aberto, confirmação manual dos pagamentos e troco quitado. Registrar a venda normalmente nos relatórios, recibo e auditoria, sem mudar o modo do restaurante.

**RF15 — Gestão de Turno de Caixa:** Abrir turno com fundo inicial em dinheiro. Registrar reforço e sangria com motivo obrigatório (limitada ao saldo em espécie). Fechar turno com contagem física e conferência dos meios, exibindo sobra ou falta.

**RF16 — Recibo Térmico e Devoluções:** Gerar recibo interno formatado para impressora térmica 58mm/80mm (`@media print` + `window.print()`), identificando o estabelecimento como **Restaurante do Chef - Comida Regional** e exibindo CNPJ **70.683.559/0001-49**, endereço **Av. Pres. Nilo Peçanha, 692 - Bessa, João Pessoa - PB, 58035-200** e telefone **(83) 98184-1310**, além do código da venda e da sequência de notas (`Recebi`/`Devolvi`), e permitindo reimpressão. Exigir PIN de `GERENTE` e motivo para cancelar/devolver venda já paga.

**RF17 — Relatórios Gerenciais:** Exibir resumo diário e por período com faturamento, quantidade de pedidos, ticket médio, totais por forma de pagamento, ranking de produtos e cancelamentos/devoluções.

**RF18 — Chave de Modo de Operação (Exclusivo Gerente):** Alternar entre **Comanda de Papel (Digitação no Caixa)** e **Pedidos Direto do Salão** exclusivamente mediante PIN do `GERENTE`. Nunca usar os termos "Online" ou "Offline" na interface.

---

## 3. Regras de Negócio (RN)

* **RN01:** Toda comanda exige identificação válida no fechamento (`Nº da Comanda de Papel` no modo papel, ou `Mesa`/`Responsável` no modo salão). A venda avulsa do RF14 é identificada automaticamente pelo código e pelo tipo Venda de balcão, sem exigir comanda física. Pagamentos mistos compõem a mesma quitação.
* **RN02:** Códigos usam `A+AAMMDD-NNNN` para venda avulsa e `S+AAMMDD-NNNN` para venda de Comanda de Papel ou pedido previamente aberto no salão. As sequências `A` e `S` são independentes, diárias, de `0001` a `9999` e geradas atomicamente usando a data local do Windows. Vendas avulsas e de papel só persistem o código quando a venda é finalizada; pedidos de salão recebem o código `S` ao serem abertos.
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
