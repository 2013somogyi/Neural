# Neural

## Desenvolvimento

```powershell
.\start-dev.ps1
```

## Supabase

Configure `backend/.env` com `DATABASE_URL` (URI PostgreSQL copiada de **Supabase → Connect**), `DB_SSL=true` e `JWT_SECRET`. Se o certificado TLS do Supabase não for confiável no ambiente Node, baixe o certificado raiz em **Supabase → Database Settings → SSL Configuration** e configure `DB_SSL_CA` com o caminho do arquivo PEM. Em hospedagens como Railway, `DB_SSL_CA` também aceita o conteúdo PEM completo como variável de ambiente. A validação do certificado permanece ativa. Se a senha do banco tiver caracteres reservados em URLs, codifique-os antes de inserir na URI. O backend acessa o banco diretamente por PostgreSQL. Nunca coloque `DATABASE_URL` em código frontend ou no repositório.

O backend conecta ao PostgreSQL remoto do Supabase usando `DATABASE_URL`. O login consulta `public.usuarios` nesse banco e valida e-mail ou login e senha pelo hash bcrypt em `senha_hash`; não usa Supabase Auth nem um banco local. Após validar um usuário e uma empresa ativos, a API emite o JWT interno usado nas rotas do sistema.

Para criar uma base Supabase vazia, execute `backend/src/db/schema.sql` uma única vez no SQL Editor do Supabase. O schema já contém as tabelas e campos atuais do sistema. Não aplique em uma base que já tenha tabelas ou dados.

## Migrações

Faça backup do banco antes de aplicar novas migrações. Execute as migrações pendentes com:

```powershell
Set-Location backend
npm run execute_migration
```

As migrações PostgreSQL são registradas por ID e checksum em `schema_migrations` e usam advisory lock para impedir execuções simultâneas.

## Usuário Master

Defina `MASTER_LOGIN`, `MASTER_PASSWORD` e as variáveis do banco no ambiente e execute:

```powershell
Set-Location backend
npm run create-master
```

A senha deve ter pelo menos 12 caracteres. A conta Master fica em uma empresa interna reservada e não é criada por HTTP.

## Planos

Os planos vigentes são o básico (R$ 159,00/mês) e o avançado (R$ 259,00/mês), conforme a documentação comercial:

- **Plano básico:** recursos essenciais para assistências de pequeno porte — clientes, equipamentos, ordens de serviço, fornecedores, equipe e controle operacional, com até 100 OS por mês.
- **Plano avançado:** tudo do básico, mais Visão geral, controle de estoque, relatórios avançados (PDF/Excel), importação e exportação de dados e OS ilimitadas.

Os dois incluem acesso ao sistema, atualizações, suporte e equipe ilimitada (administradores e técnicos) — o tamanho da equipe não diferencia os planos. As permissões são enforced no backend (`backend/src/config/plans.js` + `requireFeature`), não só na tela. Atualmente o pagamento é simulado e o cadastro aceita o plano sem integração com gateway. A integração real deve confirmar o pagamento antes de ativar a assinatura.
