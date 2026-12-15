-- Garantia automática + reserva/baixa de peças vinculadas à OS.
-- Rode uma vez no SQL Editor do Supabase. Seguro rodar mais de uma
-- vez (idempotente).
--
-- O backend NÃO depende desta migration: garantia, reserva, baixa
-- e totais funcionam com o schema atual (a fonte da verdade é
-- ordens_servico.subtotal + itens_os). A 006 é endurecimento:
-- colunas-cache de totais (sincronizadas pelo backend quando
-- existem; a detecção tem cache de 60s, então não precisa
-- reiniciar), check de status das reservas, unicidade de peça por
-- OS e índices de apoio.
--
-- Atenção: se já existirem linhas duplicadas em itens_os para a
-- mesma peça/OS (tipo 'PECA'), a criação do índice único falha e a
-- migration para nesse ponto; resolva as duplicidades e rode de
-- novo (o restante é idempotente).

-- Colunas-cache de totais: mão de obra + peças = subtotal.
ALTER TABLE public.ordens_servico
  ADD COLUMN IF NOT EXISTS valor_mao_de_obra DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS valor_pecas DECIMAL(12,2) NOT NULL DEFAULT 0.00;

-- Backfill a partir da fonte da verdade (OS antiga sem peças:
-- mão de obra = subtotal atual). Rodar de novo recalcula igual.
UPDATE public.ordens_servico o
   SET valor_pecas = COALESCE((
         SELECT SUM(i.valor_total)
           FROM public.itens_os i
          WHERE i.id_empresa = o.id_empresa
            AND i.id_os = o.id_os
            AND i.tipo = 'PECA'
       ), 0),
       valor_mao_de_obra = GREATEST(o.subtotal - COALESCE((
         SELECT SUM(i.valor_total)
           FROM public.itens_os i
          WHERE i.id_empresa = o.id_empresa
            AND i.id_os = o.id_os
            AND i.tipo = 'PECA'
       ), 0), 0);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_os_valores_pecas'
  ) THEN
    ALTER TABLE public.ordens_servico
      ADD CONSTRAINT chk_os_valores_pecas
      CHECK (valor_mao_de_obra >= 0 AND valor_pecas >= 0);
  END IF;
END $$;

-- Status de reserva só ATIVA/LIBERADA/BAIXADA. Normaliza caixa
-- antes; se houver linha com status fora do conjunto, avisa e
-- segue sem o check em vez de travar a migration inteira.
UPDATE public.reservas_estoque
   SET status = UPPER(status)
 WHERE status IN ('ativa', 'liberada', 'baixada');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_reservas_status'
  ) THEN
    BEGIN
      ALTER TABLE public.reservas_estoque
        ADD CONSTRAINT chk_reservas_status
        CHECK (status IN ('ATIVA', 'LIBERADA', 'BAIXADA'));
    EXCEPTION WHEN check_violation THEN
      RAISE NOTICE 'chk_reservas_status não aplicado: há reservas com status fora de ATIVA/LIBERADA/BAIXADA.';
    END;
  END IF;
END $$;

-- Uma linha por peça em cada OS (vincular de novo soma quantidade).
CREATE UNIQUE INDEX IF NOT EXISTS uq_itens_os_peca
  ON public.itens_os (id_empresa, id_os, id_peca)
  WHERE tipo = 'PECA';

CREATE INDEX IF NOT EXISTS idx_reservas_peca_status
  ON public.reservas_estoque (id_empresa, id_peca, status);
CREATE INDEX IF NOT EXISTS idx_itens_os_os
  ON public.itens_os (id_empresa, id_os);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_os
  ON public.movimentacoes_estoque (id_empresa, id_os);
