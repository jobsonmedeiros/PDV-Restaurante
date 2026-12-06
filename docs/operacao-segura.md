# Operação e manutenção do PDV Bessa

O PDV registra pagamentos confirmados pelo operador. Não cobra, não consulta bancos e não estorna Pix ou cartão automaticamente. Confira a maquininha, o dinheiro ou o aplicativo bancário antes de confirmar. Na devolução, devolva também pelo meio original e confirme o registro no PDV.

## Acesso e operadores

Os PINs já escolhidos pelo restaurante foram preservados. Selecione o operador correspondente e informe o PIN pessoal. O servidor aceita de 4 a 8 dígitos, limita tentativas e revoga sessões ao sair, desativar o usuário ou trocar seu PIN.

O gerente pode usar **Operadores** para cadastrar colaboradores, trocar PINs e desativar acessos. O comando **scripts/configurar-operadores.bat** é opcional para a configuração inicial ou recuperação local do gerente; não é necessário executá-lo para continuar usando uma instalação existente.

Escolha **Comanda de Papel** para a operação atual. O outro modo atende futuramente aos tablets, mantendo a confirmação manual de pagamento. Proteja o acesso ao Windows, ao diretório do projeto e ao PostgreSQL.

## Fechar uma conta

Informe o número da comanda de papel, adicione os produtos e confira os valores. Registre cada pagamento somente após verificar seu recebimento. Para dinheiro, registre as entradas em **Recebi** e o troco efetivamente entregue em **Devolvi**. O fechamento exige pagamento completo e troco pendente igual a zero.

Exemplo: conta de R$ 70,00, Pix de R$ 25,00, cédulas +60, −15, +10. O líquido é R$ 55,00 e faltam devolver R$ 10,00. Registre **Devolvi 10,00**, confira o líquido de R$ 45,00 e finalize.

Se a resposta do servidor se perder, use **Verificar fechamento**. A mesma operação será consultada sem duplicar a venda. Não abra outra aba para repetir a cobrança. A recuperação pendente fica na aba do navegador; após fechar a aba, confira o histórico de vendas antes de lançar novamente.

No salão, alterações são persistidas no servidor e o PDV atualiza a cada três segundos. Antes de fechar, todos os itens devem estar entregues ou cancelados. Qualquer alteração durante a conferência exige rever a conta e limpar/reconfirmar os pagamentos. Trocar de comanda exige limpar a conferência anterior.

## Venda de balcão e organização do caixa

Para uma quentinha, bebida ou qualquer outro produto vendido diretamente, selecione **Venda de balcão** no topo do pedido. Não é necessário preencher número de comanda ou mesa: o código é gerado ao confirmar a venda. A operação continua exigindo operador identificado, turno aberto, pagamento confirmado e registro do troco efetivamente devolvido. Para atender uma comanda física, selecione **Comanda de papel** e informe seu número.

No computador, o catálogo, os itens da venda e o recebimento ocupam áreas independentes. O pedido agrupa itens com o mesmo produto, preço histórico e autor (por exemplo, 3 × Almoço). Autores e preços diferentes continuam separados. Os controles de remoção preservam a autorização do gerente para lançamentos de outro colaborador.

Dinheiro e Pix/cartões ficam simultaneamente visíveis, com fontes maiores nos textos e valores principais. Os históricos têm páginas dimensionadas pela área disponível, sem deslocar a confirmação da venda. O rodapé indica se ainda falta pagar ou entregar troco. Em janelas muito baixas ou celulares, o layout permite rolagem para manter os controles acessíveis e a leitura proporcional.

Remova uma movimentação de dinheiro somente para corrigir um registro feito por engano. O sistema impede remover um recebimento se isso deixar uma devolução sem cobertura no histórico; revise os lançamentos na ordem em que aconteceram. Uma devolução posterior não apaga o recebimento original.

## Recebimento de dinheiro, troca de notas e prevenção de erros

As notas em circulação consideradas na operação são **R$ 2, R$ 5, R$ 10, R$ 20, R$ 50, R$ 100 e R$ 200**. Valores como R$ 3 ou R$ 30 representam combinações de notas e/ou moedas, não cédulas individuais. O campo de recebimento registra o valor efetivamente movimentado, inclusive quando houver moedas.

**Recebi / Devolvi é o próprio registro do pagamento em dinheiro.** Não existe um segundo recebimento de dinheiro separado da conferência do troco. Cada entrega do cliente gera um novo **Recebi**; cada valor efetivamente devolvido pelo caixa gera um novo **Devolvi**. Não substitua o primeiro lançamento pelo total acumulado, pois isso apaga a sequência da troca.

- **Recebido:** soma de todas as entradas registradas em Recebi.
- **Devolvido:** soma de todas as saídas registradas em Devolvi.
- **Líquido em mãos:** Recebido − Devolvido.
- **Troco ainda a devolver:** máximo entre zero e Líquido em mãos − Parcela da compra paga em dinheiro. Em pagamento misto, essa parcela é o total da conta menos os pagamentos eletrônicos confirmados.

### Moedas e sugestões de troco

Moedas comuns na operação: **R$ 0,05, R$ 0,10, R$ 0,25, R$ 0,50 e R$ 1,00**. A moeda de **R$ 0,01** mantém valor legal, embora sua última produção seja de 2004 e seja rara no comércio. O sistema aceita valores exatos e não arredonda centavos automaticamente. Referências: [Banco Central — cédulas e moedas](https://www.bcb.gov.br/cedulasemoedas/indexcedulasemoedas) e [moedas produzidas](https://www.bcb.gov.br/cedulasemoedas/moedasemitidas).

| Moeda | Características da segunda família |
| --- | --- |
| R$ 0,05 | Aço revestido de cobre, avermelhada. |
| R$ 0,10 | Aço revestido de bronze, dourada. |
| R$ 0,25 | Aço revestido de bronze, dourada e maior que a de R$ 0,10. |
| R$ 0,50 | Prateada; aço inoxidável desde 2002 e cuproníquel de 1998 a 2001. |
| R$ 1,00 | Bimetálica; desde 2002, núcleo de aço inoxidável e anel de aço revestido de bronze. De 1998 a 2001, núcleo de cuproníquel e anel de alpaca. |

Materiais conforme o [Banco Central — segunda família das moedas](https://www.bcb.gov.br/dinheirobrasileiro/segunda-familia-moedas.html). Outras famílias podem ter aparência diferente.

Dinheiro e Pix/cartões ficam separados e simultaneamente visíveis no computador. As sugestões de composição do troco não consultam o estoque da gaveta. Se restarem de 1 a 4 centavos, a tela informa a necessidade de moedas de R$ 0,01, sem descartar a diferença. Uma sugestão de adicional pode facilitar um troco em múltiplos de R$ 5 ou R$ 10, limitada a R$ 5 extras.

**Clicar na sugestão só preenche o valor.** Registre Recebi após receber o dinheiro e Devolvi após entregar o troco. Nenhuma sugestão confirma pagamento ou altera o histórico automaticamente. O troco pendente desconta todas as devoluções já realizadas.

### Exemplo 1 — compra de R$ 13,00

| Movimento efetivo | Registro no sistema | Recebido acumulado | Devolvido acumulado | Líquido em mãos | Troco ainda a devolver |
| --- | --- | --- | --- | --- | --- |
| Cliente entrega R$ 20,00 | Recebi 20,00 | R$ 20,00 | R$ 0,00 | R$ 20,00 | R$ 7,00 |
| Cliente entrega mais R$ 2,00 | Recebi 2,00 | R$ 22,00 | R$ 0,00 | R$ 22,00 | R$ 9,00 |
| Caixa entrega R$ 9,00 de troco | Devolvi 9,00 | R$ 22,00 | R$ 9,00 | R$ 13,00 | R$ 0,00 |

**Alternativa independente:** se o cliente entregar R$ 3,00 extras, em vez de R$ 2,00, os registros serão Recebi 20,00 → Recebi 3,00 → Devolvi 10,00. O recebido será R$ 23,00, permitindo devolver uma nota de R$ 10,00. Os R$ 3,00 extras podem ser compostos por notas e moedas; não existe nota de R$ 3,00.

### Exemplo 2 — compra de R$ 75,00

| Movimento efetivo | Registro no sistema | Recebido acumulado | Devolvido acumulado | Líquido em mãos | Troco ainda a devolver |
| --- | --- | --- | --- | --- | --- |
| Cliente entrega R$ 100,00 | Recebi 100,00 | R$ 100,00 | R$ 0,00 | R$ 100,00 | R$ 25,00 |
| Cliente entrega mais R$ 5,00 | Recebi 5,00 | R$ 105,00 | R$ 0,00 | R$ 105,00 | R$ 30,00 |
| Caixa entrega R$ 30,00 de troco | Devolvi 30,00 | R$ 105,00 | R$ 30,00 | R$ 75,00 | R$ 0,00 |

Os R$ 30,00 podem ser devolvidos com **uma nota de R$ 20,00 e uma de R$ 10,00**. Não existe uma única nota de R$ 30,00.

### Se o caixa já entregou parte do troco

Na mesma compra de R$ 75,00, se o caixa **já entregou os R$ 25,00 iniciais** e depois o cliente entrega mais R$ 5,00, a sequência correta é:

**Recebi 100,00 → Devolvi 25,00 → Recebi 5,00 → Devolvi 5,00.**

Após a terceira movimentação, o recebido é R$ 105,00, o devolvido é R$ 25,00 e o líquido em mãos é R$ 80,00. Portanto, **faltam devolver apenas R$ 5,00**, pois os R$ 25,00 anteriores já foram entregues. Devolver outros R$ 30,00 seria um erro.

Se o cliente devolver ao caixa alguma nota que recebeu como troco, registre esse dinheiro novamente em **Recebi**. Preserve o Devolvi anterior: ambas as movimentações realmente aconteceram.

### Cuidados durante a conferência

1. Conte e confirme cada valor entregue pelo cliente e registre-o antes de continuar. Some todas as entradas e considere também as devoluções já realizadas.
2. Mantenha o dinheiro recebido separado da gaveta até concluir a conferência e entregar o troco.
3. Evite trocas desnecessárias no meio do atendimento. Se o cliente mudar as notas ou o valor, pare e confira a sequência com calma, sem ceder à pressa.
4. Recomeçar a conferência significa revisar os registros existentes. **Não use Limpar conferência nem apague movimentos reais para começar do zero**, pois o dinheiro já pode ter mudado de mãos.
5. Registre Devolvi quando entregar o dinheiro ao cliente. Troco apenas calculado ou separado ainda não é dinheiro devolvido.
6. Edite ou remova um lançamento somente para corrigir um erro de digitação ou de registro. Uma troca posterior de notas é uma nova movimentação, não uma correção do histórico.
7. Antes de finalizar, confira Recebido, Devolvido, Líquido em mãos e Troco a devolver. O troco pendente deve estar zerado e o líquido deve corresponder à parcela da conta paga em dinheiro.

## Iniciar no Windows

Use Node.js 24 ou superior e PostgreSQL 15 ou superior. No terminal da pasta do projeto:

~~~powershell
npm.cmd ci
npm.cmd run contract:emit
npx.cmd prisma db update --dry-run
npx.cmd prisma db update
npm.cmd run build
~~~

O banco local desta sessão já foi atualizado. Em outra instalação, faça backup e confira a prévia antes de aplicar. Nunca apague ou reinicialize o banco para atualizar o sistema. Os artefatos contract.json e contract.d.ts devem acompanhar o Git.

Depois abra **scripts/iniciar-pdv.bat**. O script aguarda o servidor responder antes de abrir o navegador. O PostgreSQL precisa estar configurado para iniciar automaticamente como serviço do Windows. Para tablets, autorize a porta 3000 somente na rede privada e use uma rede protegida; não exponha o PDV diretamente à internet. Em uma instalação com HTTPS, configure COOKIE_HTTPS=true.

## Limpar dados de teste antes do primeiro atendimento

O script **scripts/limpar-dados-teste.bat** prepara uma instalação já configurada, removendo os lançamentos de teste. Ele **não apaga o banco nem suas tabelas** e preserva produtos, categorias, preços, disponibilidade, mesas, operadores, PINs e configuração.

São apagados **todos** os registros operacionais do banco selecionado: comandas e itens, pagamentos e eventos de dinheiro, turnos e movimentos de caixa, auditoria, sessões e tentativas de acesso. Não existe seleção automática entre venda de teste e venda real. Use somente antes do primeiro atendimento; depois do início da operação, preserve o histórico e use cancelamentos/devoluções.

1. Confira o DATABASE_URL da instalação local e feche o PDV, suas abas e o processo do servidor. Não faça a limpeza durante atendimento ou testes.
2. Para apenas visualizar os números de registros, execute **npm.cmd run banco:simular-limpeza**. A simulação não apaga dados nem cria backup.
3. Abra **scripts/limpar-dados-teste.bat**. Confira o nome do banco e digite a frase solicitada, **LIMPAR nome_do_banco**, exatamente como aparecer.
4. O script cria uma cópia completa pelo backup existente e verifica seu catálogo com pg_restore. Se o backup falhar, nenhum dado é apagado. PG_DUMP_PATH e PDV_BACKUP_DIR seguem as mesmas opções do backup diário.
5. A limpeza usa uma transação: uma falha reverte todas as exclusões. Não usa CASCADE, não reinicia IDs nem altera a estrutura ou os cadastros. O acesso é limitado a PostgreSQL local, com bloqueio de bancos administrativos e parâmetros extras na URL. As gravações nas tabelas ficam bloqueadas durante o backup e a limpeza.
6. Após a mensagem de conclusão, guarde o backup, inicie o PDV, entre com os PINs existentes e abra um novo turno com o fundo real. Se reutilizar o mesmo navegador dos testes, limpe os dados do site localhost:3000 para descartar conferências locais pendentes.

Sem --executar, o comando **node scripts/limpar-dados-teste.mjs** apenas simula. A execução real exige um terminal interativo e confirmação explícita. O backup verificado por catálogo não substitui testar sua restauração em outro banco.

Os testes específicos são executados por **npm.cmd run test:limpeza**. Usam somente tabelas temporárias em transação revertida, exercitando preservação de cadastros, chaves estrangeiras, falha de backup, destino incorreto e reversão de exclusões parciais. Eles não executam a limpeza das tabelas reais.

## Backup diário

- Abra **scripts/backup-diario.bat** para criar uma cópia imediatamente.
- Abra **scripts/agendar-backup.bat** para agendar a execução diária às 18h. O usuário precisa estar conectado ao Windows; execuções perdidas são retomadas quando possível.
- Para mudar o horário: execute powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/agendar-backup.ps1 -Horario 19:00.
- Copie os backups periodicamente para outro disco. A pasta backups/ não vai para o GitHub. Defina PDV_BACKUP_DIR para outro destino local se necessário.
- Se pg_dump não for localizado, configure PG_DUMP_PATH com o caminho completo do executável da instalação do PostgreSQL.

O script verifica o código de saída, o tamanho do arquivo e o catálogo de restauração com pg_restore --list. Isso não substitui testar uma restauração em um banco separado. Use pg_restore --list para conferir o arquivo. Para restaurar, pare o PDV, preserve o banco original, crie um banco separado pelo pgAdmin, restaure a cópia nele e valide os dados antes de alterar DATABASE_URL. Não restaure sobre o banco de operação sem preservar a cópia anterior.

## Verificações do projeto

~~~powershell
npm.cmd test
npm.cmd run test:integracao
npm.cmd run test:limpeza
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
node --import ./scripts/registrar-typescript.mjs scripts/verificar-integridade.ts
~~~

Os testes de integração usam dados temporários revertidos ao final e não apagam vendas reais. Sequências internas de IDs podem avançar mesmo após rollback, comportamento normal do PostgreSQL. Não execute os testes durante o atendimento, pois eles mantêm brevemente o bloqueio de operação.

Para verificar as ações HTTP, inicie a compilação atual em uma porta separada e execute o teste:

~~~powershell
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3101
# Em outro terminal:
npm.cmd run test:http
~~~

As verificações automatizadas não substituem conferir a impressora física de 58/80mm, o fechamento real do turno, o reinício do Windows, o agendamento e a restauração de backup no computador do restaurante.

## GitHub e dados locais

Envie o código e os artefatos do contrato. Não envie .env, backups, arquivos .dump, dados locais ou PINs. O .gitignore já exclui esses arquivos. Se uma credencial já tiver sido publicada anteriormente, troque-a: removê-la do arquivo atual não a remove do histórico do Git.

## Escopo validado

As verificações automatizadas aprovadas anteriormente não homologam automaticamente alterações posteriores. A revisão atual do caixa, da venda de balcão e das operações em lote foi feita por inspeção do código; os novos casos de regressão foram escritos, mas não executados. A inspeção visual ficou pendente porque o acesso ao navegador estava indisponível. O roadmap registra separadamente refinamentos funcionais ainda pendentes: múltiplas áreas, classificação configurável do painel, edição completa de categorias/códigos rápidos e conferência individual dos meios eletrônicos no fechamento do turno. Esses itens não devem ser considerados homologados nesta revisão.

## Cancelar pendências de turnos anteriores

Uma comanda aberta de turno anterior não significa venda paga. No Painel, use **Cancelar** no item e informe o PIN do gerente. O sistema exige autorização para pendências fora do turno atual, inclusive quando não há turno aberto, e registra o turno original e o gerente na auditoria. Depois de cancelar todos os itens, use **Cancelar comanda sem consumo** e confirme com o PIN para retirá-la da lista de abertas.

Se houver pagamentos registrados ou a venda já estiver fechada, o cancelamento de itens permanece bloqueado. Confira a venda e use o fluxo de devolução quando ela estiver paga; não apague pagamentos nem o histórico.
