UPDATE usuarios
   SET perfil = CASE
     WHEN perfil = 'ADMIN' THEN 'GERENTE'
     WHEN perfil IN ('FINANCEIRO','ATENDENTE','SUPERVISOR','SUPRIMENTOS','ESTOQUISTA','TECNICO') THEN 'TECNICO'
     WHEN perfil = 'GERENTE' THEN 'GERENTE'
     WHEN perfil = 'MASTER' THEN 'MASTER'
     ELSE perfil
   END;

UPDATE usuarios u
   SET perfil = 'GERENTE'
 WHERE u.id_usuario = (
         SELECT MIN(u2.id_usuario)
           FROM usuarios u2
          WHERE u2.id_empresa = u.id_empresa
       )
   AND NOT EXISTS (
         SELECT 1
           FROM usuarios u3
          WHERE u3.id_empresa = u.id_empresa
            AND u3.perfil = 'GERENTE'
       );

ALTER TABLE empresas ADD COLUMN interna SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE assinaturas ADD COLUMN plano VARCHAR(20) NOT NULL DEFAULT 'PRO';
CREATE INDEX idx_os_empresa_aberta_em ON ordens_servico (id_empresa, aberta_em);

CREATE TABLE empresa_horarios (
  id_empresa BIGINT NOT NULL,
  dia_semana SMALLINT NOT NULL,
  aberto SMALLINT NOT NULL DEFAULT 1,
  abre TIME NULL,
  fecha TIME NULL,
  PRIMARY KEY (id_empresa, dia_semana),
  CONSTRAINT fk_horarios_empresa FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa),
  CONSTRAINT chk_horario_dia CHECK (dia_semana BETWEEN 0 AND 6),
  CONSTRAINT chk_horario CHECK (aberto = 0 OR (abre IS NOT NULL AND fecha IS NOT NULL AND fecha > abre))
);

CREATE TABLE preferencias_usuario (
  id_usuario BIGINT PRIMARY KEY,
  densidade_tabela VARCHAR(20) NOT NULL DEFAULT 'normal',
  linhas_por_pagina SMALLINT NOT NULL DEFAULT 20,
  CONSTRAINT fk_preferencias_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario),
  CONSTRAINT chk_linhas_pagina CHECK (linhas_por_pagina IN (10,20,50,100))
);

CREATE TABLE os_status_config (
  id_empresa BIGINT NOT NULL,
  status_base VARCHAR(50) NOT NULL,
  rotulo VARCHAR(40) NOT NULL,
  cor CHAR(7) NOT NULL,
  PRIMARY KEY (id_empresa, status_base),
  CONSTRAINT fk_status_config_empresa FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa)
);

INSERT INTO preferencias_usuario (id_usuario)
  SELECT id_usuario FROM usuarios
  ON CONFLICT (id_usuario) DO NOTHING;

INSERT INTO os_status_config (id_empresa, status_base, rotulo, cor)
  SELECT e.id_empresa, s.status_base, s.rotulo, s.cor
    FROM empresas e
    CROSS JOIN (
      SELECT 'Aberta' status_base, 'Aberta' rotulo, '#64748B' cor
      UNION ALL SELECT 'Em Orçamento','Em Orçamento','#F59E0B'
      UNION ALL SELECT 'Aprovada','Aprovada','#3B82F6'
      UNION ALL SELECT 'Em Atendimento','Em Atendimento','#8B5CF6'
      UNION ALL SELECT 'Aguardando Peças','Aguardando Peças','#EF4444'
      UNION ALL SELECT 'Concluída','Concluída','#10B981'
      UNION ALL SELECT 'Cancelada','Cancelada','#6B7280'
    ) s
  ON CONFLICT (id_empresa, status_base) DO NOTHING;

INSERT INTO assinaturas
  (id_empresa, status, plano, inicia_em, termina_em, provedor_referencia)
  SELECT id_empresa, 'ACTIVE', 'PRO', COALESCE(criado_em, CURRENT_TIMESTAMP), NULL, 'MIGRACAO'
    FROM empresas
   WHERE ativo::text IN ('1', 'true')
  ON CONFLICT DO NOTHING;
