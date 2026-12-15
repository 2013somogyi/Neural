-- Foto e telefone do próprio usuário (Meu perfil, aberto pelo drawer).
-- Rode uma vez no SQL Editor do Supabase.
-- foto_url guarda a imagem como data URL (upload redimensionado no
-- navegador, até ~2 MB de arquivo), URL http(s) ou caminho — mesmo
-- padrão de empresas.logo_url. Sem esta migration, salvar foto/telefone
-- responde erro honesto (503 MIGRATION_REQUIRED), nunca sucesso falso;
-- nome e o restante do perfil funcionam sem ela.
ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS foto_url TEXT,
  ADD COLUMN IF NOT EXISTS telefone_normalizado VARCHAR(11);
