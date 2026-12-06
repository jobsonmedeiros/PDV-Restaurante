# Diretrizes de Desenvolvimento e Arquitetura — PDV Restaurante Bessa

## 0. Economia de Créditos e Execução (Prioridade Máxima)
* **Zero Terminal Automático:** NUNCA execute comandos no terminal (`npm test`, `npm run build`, `npm run lint`, `npx tsc`, `jest`, `vitest`, `playwright`) sem minha ordem explícita.
* **Leitura Sob Demanda:** Leia apenas os arquivos citados na pergunta ou estritamente necessários para a tarefa atual. Só consulte `docs/requisitos.md`, `roadmap.json` ou `prisma-8.md` quando a tarefa envolver regras de negócio novas, etapas do roadmap ou banco de dados.
* **Edição Cirúrgica:** Altere somente o que foi pedido. Não refatore, não reescreva nem altere trechos vizinhos sem solicitação.
* **Resposta Enxuta:** Aplique a alteração e finalize imediatamente, sem resumos longos ou explicações extras.

---

## 1. Arquitetura em 4 Camadas (Clean Architecture)
Mantenha a separação estrita de responsabilidades. Nunca misture regras de negócio ou cálculos financeiros dentro de componentes React:
1. **`src/domain/`:** Entidades (`entities/`) e serviços puros (`services/`). Zero dependência de React, Next.js ou Prisma. Valores monetários sempre como **inteiros em centavos** (`R$ 23,00` = `2300`).
2. **`src/application/`:** Casos de uso (`use-cases/`) que orquestram entidades e interfaces.
3. **`src/infrastructure/`:** Banco de dados (Prisma ORM 8 / PostgreSQL local), autenticação (`bcrypt`) e validação.
4. **`src/presentation/` e `src/app/`:** Hooks (`presentation/hooks/`), componentes pequenos (`presentation/components/`) e rotas App Router (`app/`).

---

## 2. Regras de Negócio Inegociáveis
* **Identificação de Operador:** Exigir login/operador antes de liberar ações no PDV.
* **Modos de Operação:** Controlados exclusivamente pelo perfil `GERENTE` (via PIN). Nunca exibir "Online" ou "Offline" na tela; usar **"Comanda de Papel"** e **"Pedidos Direto do Salão"**.
* **Self-Service sem Balança:** Cada porção de carne extra equivale sempre a **2 pedaços adicionais**.
* **Remoção de Itens:** Todo item guarda `inseridoPorId` e `inseridoPorNome`. O autor remove livremente seu lançamento; remover item de outro colaborador exige PIN do `GERENTE` e grava log de auditoria.
* **Fechamento Identificado:** Bloquear finalização da venda sem `Nº da Comanda de Papel` (no modo papel) ou mesa/responsável identificado.
* **Pagamento Misto e Troco:** Permitir múltiplas formas de pagamento com confirmação manual. Em dinheiro, manter histórico editável com botões dedicados **Recebi** e **Devolvi**.

---

## 3. Padrões de Código, UI e Desempenho (Clean Code)
* **Idioma:** Modelos Prisma, colunas, entidades, casos de uso, funções, variáveis e textos da interface sempre em **Português (pt-BR)**.
* **Desempenho (Windows/Chrome):** Proibido usar `<select>` nativos em áreas de ação rápida (usar botões de seleção direta ou listas clicáveis). Usar `useMemo` e `useCallback` em listas e totais.
* **Proibições de UI:** Nunca usar `window.alert()`, `window.prompt()` ou `window.confirm()` (usar modais React e banners não bloqueantes).
* **Tamanho:** Manter componentes React enxutos (até 150 linhas), extraindo subcomponentes quando necessário.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
