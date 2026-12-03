# Diretrizes de Desenvolvimento e Arquitetura — PDV Restaurante Bessa

## 1. Fonte de Verdade Obrigatória
Antes de criar, alterar ou refatorar qualquer funcionalidade, leia obrigatoriamente:
* `docs/requisitos.md` — Especificação unificada (v2.1) com todos os requisitos funcionais, regras de negócio e requisitos não funcionais.
* `roadmap.json` — Plano de execução por etapas e status das tarefas.
* `prisma-8.md` e `prisma.config.ts` — Padrões e configuração do banco de dados PostgreSQL local com Prisma ORM 8.

---

## 2. Arquitetura em 4 Camadas (Clean Architecture)
Mantenha a separação estrita de responsabilidades. Nunca misture regras de negócio ou cálculos financeiros dentro de componentes React:

1. **`src/domain/` (Domínio):**
   * Entidades (`entities/`) e serviços puros (`services/`).
   * Zero dependência de React, Next.js, Prisma ou bibliotecas externas.
   * Todos os valores monetários devem ser tratados como **inteiros em centavos** (ex.: `R$ 23,00` = `2300`).
2. **`src/application/` (Aplicação):**
   * Casos de uso (`use-cases/`) que orquestram as entidades e portas/interfaces.
3. **`src/infrastructure/` (Infraestrutura):**
   * Implementações concretas de banco de dados (Prisma/PostgreSQL), autenticação (`bcrypt`) e validação de segurança.
4. **`src/presentation/` e `src/app/` (Apresentação):**
   * Hooks controladores (`presentation/hooks/`), componentes visuais pequenos (`presentation/components/`) e rotas App Router (`app/`).

---

## 3. Regras de Negócio Inegociáveis
* **Identificação de Operador:** A tela de PDV exige identificação prévia do operador antes de liberar ações.
* **Modos de Operação:** Controlados exclusivamente pelo perfil `GERENTE` (mediante PIN). Nunca exibir os termos "Online" ou "Offline" na interface; usar **"Comanda de Papel"** e **"Pedidos Direto do Salão"**.
* **Self-Service sem Balança:** Cada porção de carne extra equivale sempre a **2 pedaços adicionais**.
* **Permissão de Remoção de Itens:** Todo item guarda `inseridoPorId` e `inseridoPorNome`. O autor remove livremente seu próprio lançamento; remover item lançado por outro colaborador exige PIN do `GERENTE` e grava log de auditoria.
* **Fechamento Obrigatório Identificado:** Bloquear a finalização da venda caso o `Nº da Comanda de Papel` (no modo papel) ou a mesa/responsável não esteja identificado.
* **Pagamento Misto e Troco:** Permitir múltiplas formas de pagamento na mesma conta com confirmação manual pelo caixa. Para dinheiro, manter o histórico editável de movimentações com botões dedicados **Recebi** e **Devolvi**.

---

## 4. Padrões de Código, UI e Desempenho (Clean Code)
* **Idioma do Código:** Modelos Prisma, colunas, entidades, casos de uso, funções, variáveis e textos da interface devem ser escritos em **Português (pt-BR)**.
* **Desempenho no Navegador (Windows/Chrome):**
  * **Proibido usar `<select>` nativos** em áreas de ação rápida (preferir botões de seleção direta ou listas clicáveis), pois causam engasgos na renderização.
  * Utilizar `useMemo` e `useCallback` para evitar recálculos desnecessários em listas e totais.
* **Proibições de UI:** Nunca utilizar `window.alert()`, `window.prompt()` ou `window.confirm()`. Utilizar modais React próprios e banners de feedback não bloqueantes.
* **Tamanho dos Arquivos:** Manter componentes React enxutos (idealmente até 150 linhas), extraindo subcomponentes sempre que necessário.
