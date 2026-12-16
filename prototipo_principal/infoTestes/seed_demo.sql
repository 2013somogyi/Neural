-- =============================================================================
-- SEED DE DEMONSTRAÇÃO — NEURAL / SUPABASE POSTGRESQL
-- Arquivo preparado para execução direta no SQL Editor do Supabase.
-- Pré-requisito: schema_banco_1.5.txt já aplicado em uma base nova.
-- Execute este arquivo UMA ÚNICA VEZ. Os IDs de demonstração são fixos.
-- Não apaga dados. Se a empresa de demonstração já existir, aborta antes
-- de inserir qualquer registro para evitar duplicidade.
--
-- Usuários de demonstração: senha Teste@123 (hash bcrypt armazenado).
-- =============================================================================

BEGIN;

SET LOCAL search_path TO public;

DO $seed_preflight$
BEGIN
    IF EXISTS (
        SELECT 1
          FROM public.empresas
         WHERE id_empresa = 1001
            OR cnpj_normalizado = '10000000000145'
    ) THEN
        RAISE EXCEPTION
            'Seed cancelado: a empresa/IDs de demonstração já existem. Não execute novamente em uma base já populada.';
    END IF;
END;
$seed_preflight$;

-- ---------------------------------------------------------------------------
-- 1. EMPRESA
--    Colunas do schema atual:
--      nome, cnpj_normalizado, email, telefone_normalizado  (tabela base)
--      nome_juridico, logradouro, numero, complemento,
--      bairro, cidade, uf, cep, modelo_estoque              (migration 001)
-- ---------------------------------------------------------------------------
INSERT INTO empresas (
    id_empresa,
    nome,
    nome_juridico,
    cnpj_normalizado,
    email,
    telefone_normalizado,
    logradouro,
    numero,
    complemento,
    bairro,
    cidade,
    uf,
    cep,
    modelo_estoque,
    proximo_numero_os,
    ativo
) VALUES (
    1001,
    'Horizonte Assistencia Tecnica',
    'Horizonte Solucoes em Tecnologia Ltda.',
    '10000000000145',          -- CNPJ fictício válido para testes
    'contato@horizonte.example',
    '11400012340',             -- phone digits-only (11 chars)
    'Rua das Oficinas',
    '125',
    NULL,
    'Vila Mariana',
    'Sao Paulo',
    'SP',
    '04000000',                -- CEP digits-only (8 chars)
    'Com Estoque',
    2026005,
    1
);

-- ---------------------------------------------------------------------------
-- 2. USUÁRIOS
--    Colunas do schema atual:
--      id_usuario, id_empresa, nome, email,
--      login_normalizado, senha_hash, perfil, ativo
--    IMPORTANTE: login_normalizado (não "login") e hash $2b$ (não $2y$)
-- ---------------------------------------------------------------------------
INSERT INTO usuarios (
    id_usuario, id_empresa, nome, email,
    login_normalizado, senha_hash, perfil, ativo
) VALUES
(
    1101, 1001,
    'Carlos Eduardo Lima',
    'carlos.lima@horizonte.example',
    'admin.demo',
    '$2b$12$wvL7U7Cxw4vYW54zCjCYi.60hB5n2SxBUZahyU.N3v5mXTNvGvnlK',
    'GERENTE', 1
),
(
    1102, 1001,
    'Beatriz Oliveira Santos',
    'beatriz.santos@horizonte.example',
    'beatriz.atendimento',
    '$2b$12$wvL7U7Cxw4vYW54zCjCYi.60hB5n2SxBUZahyU.N3v5mXTNvGvnlK',
    'TECNICO', 1
),
(
    1103, 1001,
    'Ana Paula Nogueira',
    'ana.nogueira@horizonte.example',
    'ana.tecnica',
    '$2b$12$wvL7U7Cxw4vYW54zCjCYi.60hB5n2SxBUZahyU.N3v5mXTNvGvnlK',
    'TECNICO', 1
),
(
    1104, 1001,
    'Bruno Martins Ferreira',
    'bruno.ferreira@horizonte.example',
    'bruno.tecnico',
    '$2b$12$wvL7U7Cxw4vYW54zCjCYi.60hB5n2SxBUZahyU.N3v5mXTNvGvnlK',
    'TECNICO', 1
);

-- ---------------------------------------------------------------------------
-- 3. ASSINATURA (required for login: empresas must have an active assinatura
--    when the query joins on e.ativo = 1; the login route does NOT join
--    assinaturas, so this is optional — but good to have for future routes)
-- ---------------------------------------------------------------------------
INSERT INTO assinaturas (
    id_assinatura, id_empresa, status, plano,
    inicia_em, termina_em
) VALUES (
    1, 1001, 'ACTIVE', 'PRO',
    '2026-01-01 00:00:00',
    '2027-01-01 00:00:00'
);

-- ---------------------------------------------------------------------------
-- 4. FUNCIONÁRIOS (replaces "tecnicos" table)
--    Colunas do schema atual:
--      id_funcionario, id_empresa, id_usuario, nome, cpf_normalizado, ativo
--      cargo, salario_fixo, telefone_normalizado  (migration 001)
-- ---------------------------------------------------------------------------
INSERT INTO funcionarios (
    id_funcionario, id_empresa, id_usuario,
    nome, cpf_normalizado,
    cargo, salario_fixo, telefone_normalizado,
    ativo
) VALUES
(
    1201, 1001, 1103,
    'Ana Paula Nogueira', '10000000523',
    'Tecnico', 3800.00, NULL,
    1
),
(
    1202, 1001, 1104,
    'Bruno Martins Ferreira', '10000000604',
    'Tecnico', 3400.00, NULL,
    1
);

-- ---------------------------------------------------------------------------
-- 5. CLIENTES
--    Colunas do schema atual:
--      nome, telefone_normalizado (NOT NULL), email, cep, logradouro,
--      numero, complemento, bairro, cidade, uf, ativo
--      cpf_cnpj, rg, ponto_referencia, detalhes_geral  (migration 001)
-- ---------------------------------------------------------------------------
INSERT INTO clientes (
    id_cliente, id_empresa,
    nome, telefone_normalizado, email,
    cep, logradouro, numero, bairro, cidade, uf,
    cpf_cnpj, ponto_referencia,
    ativo
) VALUES
(
    1301, 1001,
    'Mariana Almeida Costa', '11900000101', 'mariana.costa@example.com',
    '04119000', 'Rua Afonso Celso', '310', 'Vila Mariana', 'Sao Paulo', 'SP',
    '10000000108', 'Proximo ao metrô Vila Mariana',
    1
),
(
    1302, 1001,
    'Rafael de Souza Mendes', '11900000102', 'rafael.mendes@example.com',
    '04010100', 'Rua Domingos de Morais', '840', 'Vila Mariana', 'Sao Paulo', 'SP',
    '10000000280', NULL,
    1
),
(
    1303, 1001,
    'Camila Rodrigues Barros', '11900000103', 'camila.barros@example.com',
    '04102000', 'Rua Vergueiro', '1550', 'Paraiso', 'Sao Paulo', 'SP',
    '10000000361', NULL,
    1
),
(
    1304, 1001,
    'Paulo Henrique Ribeiro', '11900000104', 'paulo.ribeiro@example.com',
    '04015000', 'Rua Joaquim Tavora', '620', 'Vila Mariana', 'Sao Paulo', 'SP',
    '10000000442', NULL,
    1
);

-- ---------------------------------------------------------------------------
-- 6. FORNECEDORES
--    cnpj_normalizado (14 digits, NOT "cnpj")
-- ---------------------------------------------------------------------------
INSERT INTO fornecedores (
    id_fornecedor, id_empresa,
    nome, cnpj_normalizado,
    telefone_normalizado, email,
    ativo
) VALUES
(
    1501, 1001,
    'Distribuidora Central de Componentes Ltda.', '10000000000226',
    '11300015010', 'vendas@centralcomponentes.example',
    1
),
(
    1502, 1001,
    'Importadora TecnoPartes Brasil Ltda.', '10000000000307',
    '11300015020', 'comercial@tecnopartes.example',
    1
);

-- ---------------------------------------------------------------------------
-- 7. SERVIÇOS (replaces "produtos" tipo=SERVICO)
-- ---------------------------------------------------------------------------
INSERT INTO servicos (
    id_servico, id_empresa, nome, descricao, preco, ativo
) VALUES
(
    1605, 1001, 'Diagnostico tecnico',
    'Analise inicial e identificacao da falha do equipamento.',
    60.00, 1
),
(
    1606, 1001, 'Mao de obra de reparo eletronico',
    'Servico tecnico de substituicao e reparo de componentes.',
    120.00, 1
),
(
    1607, 1001, 'Servico de substituicao de componente',
    'Mao de obra para desmontagem, substituicao e testes do componente.',
    90.00, 1
);

-- ---------------------------------------------------------------------------
-- 8. ITENS DE ESTOQUE (replaces "produtos" tipo=PECA)
--    id_peca, id_empresa, id_fornecedor, nome, sku,
--    saldo_fisico, saldo_reservado, estoque_minimo,
--    custo_unitario, preco_venda, ativo
--    categoria  (migration 001)
-- ---------------------------------------------------------------------------
INSERT INTO itens_estoque (
    id_peca, id_empresa, id_fornecedor,
    nome, sku,
    saldo_fisico, saldo_reservado, estoque_minimo,
    custo_unitario, preco_venda,
    categoria, ativo
) VALUES
(
    1601, 1001, 1501,
    'Display Samsung Galaxy A52', 'TEL-SAM-A52',
    3, 0, 2,
    240.00, 389.00,
    'Telas', 1
),
(
    1602, 1001, 1501,
    'Bateria para iPhone 11', 'BAT-IP11',
    2, 0, 2,
    110.00, 189.00,
    'Baterias', 1
),
(
    1603, 1001, 1501,
    'Conector de carga USB-C', 'CON-USB-C',
    8, 1, 3,
    18.50, 45.00,
    'Conectores', 1
),
(
    1604, 1001, 1501,
    'Flex de carga Motorola Moto G60', 'FLEX-MG60',
    1, 0, 2,
    68.00, 129.00,
    'Flex', 1
),
(
    1608, 1001, 1502,
    'Display Samsung Galaxy A34', 'TEL-SAM-A34',
    0, 0, 1,
    270.00, 389.00,
    'Telas', 1
);

-- ---------------------------------------------------------------------------
-- 9. ORDENS DE SERVIÇO
--    New schema: ordens_servico (not "os")
--    id_criador (not id_usuario_abertura)
--    equipamento_tipo/marca/modelo/identificador (not id_equipamento FK)
--    relato (not relato_problema)
--    status values differ from old schema
--    Extra columns from migration 001: tipo_documento, prioridade,
--      id_tecnico_responsavel, prazo_garantia_dias, etc.
-- ---------------------------------------------------------------------------
INSERT INTO ordens_servico (
    id_os, id_empresa, numero_os,
    id_cliente, id_criador,
    status, tipo_documento, prioridade,
    equipamento_tipo, equipamento_marca, equipamento_modelo, equipamento_identificador,
    relato,
    id_tecnico_responsavel, prazo_garantia_dias,
    subtotal, desconto_percentual, valor_desconto, valor_liquido,
    aberta_em, concluida_em, data_fim_garantia
) VALUES
(
    1701, 1001, 2026001,
    1303, 1102,
    'Concluída', 'OS', 'Média',
    'Smartphone', 'Apple', 'iPhone 11', 'DEMO-AP-IP11-003',
    'Bateria descarrega rapidamente e o aparelho desliga antes de atingir 10%.',
    1201, 90,
    309.00, 3.24, 10.01, 298.99,
    '2026-11-10 09:20:00', '2026-11-12 16:40:00', '2027-02-10'
),
(
    1702, 1001, 2026002,
    1302, 1102,
    'Aguardando Peças', 'OS', 'Média',
    'Smartphone', 'Samsung', 'Galaxy A34', 'DEMO-SM-A34-002',
    'Tela apresenta linhas verticais e nao responde ao toque em parte da area.',
    1202, 90,
    449.00, 0.00, 0.00, 449.00,
    '2026-11-25 10:15:00', NULL, NULL
),
(
    1703, 1001, 2026003,
    1301, 1102,
    'Em Atendimento', 'OS', 'Média',
    'Notebook', 'Dell', 'Latitude 5420', 'DEMO-DL-5420-001',
    'Notebook nao reconhece o carregador e apresenta falha na conexao USB-C.',
    1202, 90,
    165.00, 0.00, 0.00, 165.00,
    '2026-11-27 14:30:00', NULL, NULL
),
(
    1704, 1001, 2026004,
    1304, 1102,
    'Concluída', 'OS', 'Média',
    'Smartphone', 'Motorola', 'Moto G60', 'DEMO-MO-G60-004',
    'Aparelho carrega somente quando o cabo fica inclinado.',
    1201, 90,
    219.00, 4.11, 9.00, 210.00,
    '2026-11-12 11:00:00', '2026-11-14 15:10:00', '2027-02-12'
);

-- ---------------------------------------------------------------------------
-- 10. ITENS DAS OS
-- ---------------------------------------------------------------------------
INSERT INTO itens_os (
    id_item_os, id_empresa, id_os,
    tipo, id_servico, id_peca,
    descricao, quantidade, valor_unitario, valor_total
) VALUES
(
    1801, 1001, 1701,
    'PECA', NULL, 1602,
    'Bateria para iPhone 11', 1, 189.00, 189.00
),
(
    1802, 1001, 1701,
    'SERVICO', 1606, NULL,
    'Mao de obra de reparo eletronico', 1, 120.00, 120.00
),
(
    1803, 1001, 1702,
    'PECA', NULL, 1608,
    'Display Samsung Galaxy A34', 1, 389.00, 389.00
),
(
    1804, 1001, 1702,
    'SERVICO', 1605, NULL,
    'Diagnostico tecnico', 1, 60.00, 60.00
),
(
    1805, 1001, 1703,
    'PECA', NULL, 1603,
    'Conector de carga USB-C', 1, 45.00, 45.00
),
(
    1806, 1001, 1703,
    'SERVICO', 1606, NULL,
    'Mao de obra de reparo eletronico', 1, 120.00, 120.00
),
(
    1807, 1001, 1704,
    'PECA', NULL, 1604,
    'Flex de carga Motorola Moto G60', 1, 129.00, 129.00
),
(
    1808, 1001, 1704,
    'SERVICO', 1607, NULL,
    'Servico de substituicao de componente', 1, 90.00, 90.00
);

INSERT INTO reservas_estoque (
    id_reserva, id_empresa, id_item_os, id_peca, quantidade, status
) VALUES (
    1, 1001, 1805, 1603, 1, 'ATIVA'
);

INSERT INTO movimentacoes_estoque (
    id_movimentacao, id_empresa, id_peca, id_os, id_usuario,
    tipo, quantidade_anterior, delta, quantidade_posterior, motivo
) VALUES
(2101, 1001, 1601, NULL, 1101, 'ENTRADA', 0, 3, 3, 'Saldo inicial de demonstração.'),
(2102, 1001, 1602, NULL, 1101, 'ENTRADA', 0, 3, 3, 'Saldo inicial de demonstração.'),
(2103, 1001, 1602, 1701, 1103, 'CONSUMO', 3, -1, 2, 'Peça aplicada na OS 2026001.'),
(2104, 1001, 1603, NULL, 1101, 'ENTRADA', 0, 8, 8, 'Saldo inicial de demonstração.'),
(2105, 1001, 1603, 1703, 1103, 'RESERVA', 8, 0, 8, 'Reserva da peça para a OS 2026003.'),
(2106, 1001, 1604, NULL, 1101, 'ENTRADA', 0, 2, 2, 'Saldo inicial de demonstração.'),
(2107, 1001, 1604, 1704, 1103, 'CONSUMO', 2, -1, 1, 'Peça aplicada na OS 2026004.');

INSERT INTO alertas_estoque (
    id_alerta, id_empresa, id_peca, id_os, episodio,
    saldo_disponivel_no_alerta, estoque_minimo, status
) VALUES (
    1, 1001, 1604, 1704, 1, 1, 2, 'OPEN'
);

INSERT INTO minutas_compra (
    id_minuta, id_empresa, id_alerta, status
) VALUES (
    1, 1001, 1, 'DRAFT'
);

INSERT INTO itens_minuta_compra (
    id_minuta, id_empresa, id_peca, quantidade_sugerida
) VALUES (
    1, 1001, 1604, 1
);

INSERT INTO os_historico_status (
    id_empresa, id_os, status_anterior, status_novo, id_usuario_mudou
) VALUES
(1001, 1701, 'Em Atendimento', 'Concluída', 1101),
(1001, 1702, 'Em Atendimento', 'Aguardando Peças', 1101),
(1001, 1703, 'Aprovada', 'Em Atendimento', 1101),
(1001, 1704, 'Em Atendimento', 'Concluída', 1101);

INSERT INTO empresa_horarios (id_empresa,dia_semana,aberto,abre,fecha) VALUES
(1001,1,1,'08:00','18:00'),(1001,2,1,'08:00','18:00'),(1001,3,1,'08:00','18:00'),
(1001,4,1,'08:00','18:00'),(1001,5,1,'08:00','18:00'),(1001,6,1,'08:00','12:00'),(1001,0,0,NULL,NULL);

INSERT INTO os_status_config (id_empresa,status_base,rotulo,cor) VALUES
(1001,'Aberta','Aberta','#64748B'),(1001,'Em Orçamento','Em Orçamento','#F59E0B'),
(1001,'Aprovada','Aprovada','#3B82F6'),(1001,'Em Atendimento','Em Atendimento','#8B5CF6'),
(1001,'Aguardando Peças','Aguardando Peças','#EF4444'),(1001,'Concluída','Concluída','#10B981'),
(1001,'Cancelada','Cancelada','#6B7280');

-- ---------------------------------------------------------------------------
-- AJUSTE DAS SEQUÊNCIAS IDENTITY
-- Como os IDs de demonstração são explícitos, alinha as sequências para que
-- os próximos cadastros automáticos não tentem reutilizar esses identificadores.
-- ---------------------------------------------------------------------------
DO $seed_sequences$
DECLARE
    item RECORD;
    max_id BIGINT;
    sequence_name TEXT;
BEGIN
    FOR item IN
        SELECT *
          FROM (VALUES
            ('empresas', 'id_empresa'),
            ('usuarios', 'id_usuario'),
            ('assinaturas', 'id_assinatura'),
            ('clientes', 'id_cliente'),
            ('fornecedores', 'id_fornecedor'),
            ('funcionarios', 'id_funcionario'),
            ('servicos', 'id_servico'),
            ('itens_estoque', 'id_peca'),
            ('ordens_servico', 'id_os'),
            ('orcamentos', 'id_orcamento'),
            ('itens_os', 'id_item_os'),
            ('reservas_estoque', 'id_reserva'),
            ('movimentacoes_estoque', 'id_movimentacao'),
            ('alertas_estoque', 'id_alerta'),
            ('minutas_compra', 'id_minuta'),
            ('audit_logs', 'id'),
            ('notification_outbox', 'id'),
            ('comentarios_os', 'id_comentario'),
            ('notificacoes', 'id_notificacao'),
            ('os_historico_status', 'id_historico')
          ) AS sequences(table_name, column_name)
    LOOP
        EXECUTE format(
            'SELECT MAX(%I) FROM public.%I',
            item.column_name,
            item.table_name
        ) INTO max_id;

        sequence_name := pg_get_serial_sequence(
            format('public.%I', item.table_name),
            item.column_name
        );

        IF sequence_name IS NOT NULL AND max_id IS NOT NULL THEN
            PERFORM setval(sequence_name, max_id, TRUE);
        END IF;
    END LOOP;
END;
$seed_sequences$;

COMMIT;

-- ---------------------------------------------------------------------------
-- VERIFICAÇÃO
-- ---------------------------------------------------------------------------
SELECT 'empresas'       AS tabela, COUNT(*) AS linhas FROM empresas       WHERE id_empresa = 1001
UNION ALL
SELECT 'usuarios',       COUNT(*) FROM usuarios       WHERE id_empresa = 1001
UNION ALL
SELECT 'funcionarios',   COUNT(*) FROM funcionarios   WHERE id_empresa = 1001
UNION ALL
SELECT 'clientes',       COUNT(*) FROM clientes       WHERE id_empresa = 1001
UNION ALL
SELECT 'fornecedores',   COUNT(*) FROM fornecedores   WHERE id_empresa = 1001
UNION ALL
SELECT 'servicos',       COUNT(*) FROM servicos        WHERE id_empresa = 1001
UNION ALL
SELECT 'itens_estoque',  COUNT(*) FROM itens_estoque  WHERE id_empresa = 1001
UNION ALL
SELECT 'ordens_servico', COUNT(*) FROM ordens_servico WHERE id_empresa = 1001
UNION ALL
SELECT 'itens_os',       COUNT(*) FROM itens_os       WHERE id_empresa = 1001;
