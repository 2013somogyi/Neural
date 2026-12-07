# N Neural

## Desenvolvimento

```powershell
.\start-dev.ps1
```

## Migrações

Faça backup com `mysqldump` antes de migrar. Execute todas as migrações pendentes com:

```powershell
cd backend
npm run execute_migration
```

As migrations são registradas por ID e checksum em `schema_migrations`. DDL é implícito no MySQL; os arquivos devem ser idempotentes.

## Usuário Master

Defina `MASTER_LOGIN`, `MASTER_PASSWORD` e as variáveis do banco no ambiente e execute:

```powershell
cd backend
npm run create-master
```

A senha deve ter pelo menos 12 caracteres. A conta Master fica em uma empresa interna reservada e não é criada por HTTP.

## Planos

Os planos vigentes são BÁSICO (R$ 159,90) e PRO (R$ 259,90). Atualmente o pagamento é simulado no backend e o cadastro aceita o plano sem integração com gateway. A integração real deve confirmar o pagamento antes de ativar a assinatura.
