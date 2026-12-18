# Mercado nacional — dono da migration

O API-POINTFFC é o único executor de migrations do MySQL compartilhado. A migration 0034 reproduz a estrutura aditiva do APP PR #59; não executar `prisma migrate deploy` no APP, que não possui todo o histórico.

O bootstrap de produção mantém o lock e histórico existentes. Antes do Prisma CLI, verifica a estrutura de eventual tabela existente (colunas, tipos, obrigatoriedade, PK e índices); uma estrutura divergente bloqueia o deploy sem alterar a tabela. O CREATE TABLE IF NOT EXISTS adota uma tabela equivalente já criada manualmente, sem apagar seus dados. Após a aplicação, o bootstrap confere novamente a tabela. Os executores e schemas históricos não são alterados.

Antes de promover, validar o backup e o alvo real do API, conferir os logs `national_market_preflight`, `cli_post_0030`, `national_market_verify` e verificar o histórico da 0034 concluída. A tabela pode estar vazia: a importação real é uma etapa independente do APP. Não usar `migrate reset`, `db push` ou `migrate dev` em produção. A migração não concede novas permissões; confirmar leitura do usuário configurado no APP.

Se a tabela já foi criada fora do bootstrap e é divergente: bloquear, conferir estrutura com DBA e preservar os registros. Não resolver migration manualmente sem verificação.
