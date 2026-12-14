-- Configurações por categoria (Ordens de serviço, Estoque e compras,
-- Financeiro, Notificações, Preferências) do painel Configurações.
-- Rodar uma vez no SQL Editor do Supabase (banco de produção).
-- Seguro rodar mais de uma vez.
CREATE TABLE IF NOT EXISTS public.empresa_configuracoes (
  id_empresa BIGINT NOT NULL REFERENCES public.empresas(id_empresa),
  categoria VARCHAR(40) NOT NULL,
  dados JSONB NOT NULL DEFAULT '{}'::jsonb,
  atualizado_em TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_empresa, categoria)
);
