USE NEURAL;

ALTER TABLE usuarios MODIFY perfil ENUM('ADMIN','GERENTE','SUPERVISOR','FINANCEIRO','ATENDENTE','TECNICO','SUPRIMENTOS','ESTOQUISTA','MASTER') NOT NULL;

UPDATE usuarios SET perfil =
  CASE
    WHEN perfil = 'ADMIN' THEN 'GERENTE'
    WHEN perfil IN ('FINANCEIRO','ATENDENTE','SUPERVISOR','SUPRIMENTOS','ESTOQUISTA','TECNICO') THEN 'TECNICO'
    WHEN perfil = 'GERENTE' THEN 'GERENTE'
  END;

ALTER TABLE usuarios MODIFY perfil ENUM('MASTER','GERENTE','TECNICO') NOT NULL;

UPDATE usuarios u
JOIN (
  SELECT e.id_empresa, MIN(u2.id_usuario) AS id_usuario
  FROM empresas e
  JOIN usuarios u2 ON u2.id_empresa=e.id_empresa
  WHERE NOT EXISTS (
    SELECT 1 FROM usuarios u3
    WHERE u3.id_empresa=e.id_empresa AND u3.perfil='GERENTE'
  )
  GROUP BY e.id_empresa
) falta ON falta.id_empresa=u.id_empresa AND falta.id_usuario=u.id_usuario
SET u.perfil='GERENTE';

ALTER TABLE empresas ADD COLUMN interna TINYINT(1) NOT NULL DEFAULT 0;

ALTER TABLE assinaturas ADD COLUMN plano ENUM('BASICO','PRO') NOT NULL DEFAULT 'PRO';

ALTER TABLE ordens_servico ADD KEY idx_os_empresa_aberta_em (id_empresa, aberta_em);

CREATE TABLE empresa_horarios (
  id_empresa BIGINT UNSIGNED NOT NULL,
  dia_semana TINYINT NOT NULL,
  aberto TINYINT(1) NOT NULL DEFAULT 1,
  abre TIME NULL,
  fecha TIME NULL,
  PRIMARY KEY (id_empresa, dia_semana),
  CONSTRAINT fk_horarios_empresa FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa),
  CONSTRAINT chk_horario_dia CHECK (dia_semana BETWEEN 0 AND 6),
  CONSTRAINT chk_horario CHECK (aberto = 0 OR (abre IS NOT NULL AND fecha IS NOT NULL AND fecha > abre))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE preferencias_usuario (
  id_usuario BIGINT UNSIGNED NOT NULL,
  densidade_tabela ENUM('compact','normal','comfortable') NOT NULL DEFAULT 'normal',
  linhas_por_pagina SMALLINT NOT NULL DEFAULT 20,
  PRIMARY KEY (id_usuario),
  CONSTRAINT fk_preferencias_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario),
  CONSTRAINT chk_linhas_pagina CHECK (linhas_por_pagina IN (10,20,50,100))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE os_status_config (
  id_empresa BIGINT UNSIGNED NOT NULL,
  status_base ENUM('Aberta','Em Orçamento','Aprovada','Em Atendimento','Aguardando Peças','Concluída','Cancelada') NOT NULL,
  rotulo VARCHAR(40) NOT NULL,
  cor CHAR(7) NOT NULL,
  PRIMARY KEY (id_empresa, status_base),
  CONSTRAINT fk_status_config_empresa FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO preferencias_usuario (id_usuario)
  SELECT id_usuario FROM usuarios;

INSERT IGNORE INTO os_status_config (id_empresa, status_base, rotulo, cor)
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
  ) s;

INSERT IGNORE INTO assinaturas
  (id_empresa, status, plano, inicia_em, termina_em, provedor_referencia)
  SELECT id_empresa, 'ACTIVE', 'PRO', COALESCE(criado_em, CURRENT_TIMESTAMP(6)), NULL, 'MIGRACAO'
  FROM empresas
  WHERE ativo = 1;
