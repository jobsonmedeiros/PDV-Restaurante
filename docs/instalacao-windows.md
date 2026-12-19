# Instalação do PDV em outro computador

O instalador inclui o aplicativo, o servidor Node.js e o navegador Electron. Não é necessário instalar Node.js, npm ou um navegador separadamente.

É necessário ter acesso a PostgreSQL 15 ou superior, instalado no computador ou disponível em outro servidor. O instalador mostra os requisitos e oferece o link oficial: https://www.postgresql.org/download/windows/.

## Preparação

1. Instale o PDV pelo executável atualizado.
2. Ao abrir pela primeira vez, o PDV cria um arquivo `.env` de exemplo e informa sua localização. Clique em **Abrir configuração** e edite `DATABASE_URL` com o servidor, a porta, o nome do banco e as credenciais reais. Salve e clique em **Verificar novamente**.
3. O responsável técnico deve restaurar o banco do restaurante ou preparar a estrutura compatível com `src/prisma/contract.prisma`. Um PostgreSQL instalado sem o banco e as tabelas não é suficiente. Este projeto usa Prisma 8; não execute o exemplo antigo `prisma migrate deploy --schema prisma/schema.prisma`.
4. Também deve existir um gerente ativo. A configuração inicial ou recuperação é feita pelo responsável técnico usando o procedimento de operadores do projeto. Não há PIN padrão.

Não copie a conexão de desenvolvimento para outra máquina sem conferir o destino. `localhost` aponta para a própria máquina em que o PDV está sendo executado. Para um banco compartilhado, configure o endereço do servidor e as regras de acesso na rede.

## O que é verificado antes de abrir

- Configuração da conexão e arquivos necessários ao banco.
- Conexão, autenticação, existência do banco e PostgreSQL 15 ou superior.
- Tabelas e colunas declaradas no contrato que acompanha o aplicativo.
- Permissões de acesso às tabelas e existência de um gerente ativo.
- Disponibilidade da porta local do servidor e sua inicialização.

Quando há uma pendência, o PDV mostra a orientação, permite abrir a configuração e verificar novamente. Ele não cria o banco, não executa migrações, não altera tabelas e não cria usuários automaticamente. As consultas de verificação são executadas em uma transação somente de leitura. Estrutura, permissões e gerente precisam ser preparados antes de liberar o uso.

Após alterar esses arquivos de inicialização, gere um novo instalador: os executáveis produzidos anteriormente não recebem a verificação automaticamente.
