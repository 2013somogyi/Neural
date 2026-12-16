-- =============================================================================
-- DADOS ADICIONAIS DE DEMONSTRAÇÃO — NEURAL / SUPABASE POSTGRESQL
-- Execute ESTE arquivo no SQL Editor DEPOIS de seed_demo.sql.
-- Inclui 50 clientes, 50 fornecedores, 50 pecas e 50 ordens de servico.
-- Tambem inclui itens das OS, orcamentos, movimentacoes, reservas e alertas
-- para manter os relacionamentos e os saldos de estoque coerentes.
--
-- Todos os registros sao ficticios e destinados somente a testes.
-- Emails usam dominios .example e nao representam caixas postais reais.
-- IDs reservados: clientes 1305-1354, fornecedores 1503-1552,
-- pecas 1609-1658, OS 1705-1754, itens_os 1809-1908.
-- Execute uma unica vez.
-- =============================================================================

BEGIN;
SET LOCAL search_path TO public;

DO $preflight$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.empresas WHERE id_empresa=1001) THEN
        RAISE EXCEPTION 'Execute primeiro seed_demo.sql: empresa de demonstracao 1001 nao encontrada.';
    END IF;
    IF (SELECT COUNT(*) FROM public.usuarios WHERE id_empresa=1001 AND id_usuario IN (1101,1103,1104)) <> 3
       OR (SELECT COUNT(*) FROM public.funcionarios WHERE id_empresa=1001 AND id_funcionario IN (1201,1202)) <> 2
       OR (SELECT COUNT(*) FROM public.servicos WHERE id_empresa=1001 AND id_servico IN (1605,1606,1607)) <> 3 THEN
        RAISE EXCEPTION 'Cadastros base ausentes: confira usuarios, funcionarios e servicos da seed_demo.sql.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.clientes WHERE id_cliente BETWEEN 1305 AND 1354)
       OR EXISTS (SELECT 1 FROM public.fornecedores WHERE id_fornecedor BETWEEN 1503 AND 1552)
       OR EXISTS (SELECT 1 FROM public.itens_estoque WHERE id_peca BETWEEN 1609 AND 1658)
       OR EXISTS (SELECT 1 FROM public.ordens_servico WHERE id_os BETWEEN 1705 AND 1754 OR numero_os BETWEEN 2026005 AND 2026054)
       OR EXISTS (SELECT 1 FROM public.itens_os WHERE id_item_os BETWEEN 1809 AND 1908)
       OR EXISTS (SELECT 1 FROM public.orcamentos WHERE id_orcamento BETWEEN 1 AND 6)
       OR EXISTS (SELECT 1 FROM public.reservas_estoque WHERE id_reserva BETWEEN 2 AND 16)
       OR EXISTS (SELECT 1 FROM public.movimentacoes_estoque WHERE id_movimentacao BETWEEN 2201 AND 2270)
       OR EXISTS (SELECT 1 FROM public.alertas_estoque WHERE id_alerta BETWEEN 2 AND 11)
       OR EXISTS (SELECT 1 FROM public.minutas_compra WHERE id_minuta BETWEEN 2 AND 11) THEN
        RAISE EXCEPTION 'Carga adicional cancelada: um ou mais IDs reservados ja estao em uso. Nao execute novamente.';
    END IF;
END;
$preflight$;

-- 1. CINQUENTA CLIENTES FICTICIOS
INSERT INTO public.clientes
(id_cliente,id_empresa,nome,cpf_cnpj,rg,ponto_referencia,detalhes_geral,telefone_normalizado,email,cep,logradouro,numero,complemento,bairro,cidade,uf,ativo)
VALUES
(1305,1001,'Fernanda Alves Moreira','70000000078','SP-30000000-1','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000000','cliente01@contato.horizonte.example','04110001','Rua das Acacias','120','Apto 12','Vila Mariana','Sao Paulo','SP',1),
(1306,1001,'Gustavo Henrique Pacheco','70000000159','SP-30000137-2','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000001','cliente02@contato.horizonte.example','05422002','Rua do Comercio','127',NULL,'Pinheiros','Sao Paulo','SP',1),
(1307,1001,'Renata Cristina Figueiredo','70000000230','SP-30000274-3',NULL,'Cadastro ficticio para ambiente de testes.','11981000002','cliente03@contato.horizonte.example','09020003','Rua das Flores','134',NULL,'Jardim','Santo Andre','SP',1),
(1308,1001,'Marcelo Augusto Tavares','70000000310','SP-30000411-4','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000003','cliente04@contato.horizonte.example','09710004','Rua Dom Pedro II','141',NULL,'Centro','Sao Bernardo do Campo','SP',1),
(1309,1001,'Juliana Martins Carvalho','70000000400','SP-30000548-5','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000004','cliente05@contato.horizonte.example','07020005','Avenida Central','148','Apto 13','Vila Augusta','Guarulhos','SP',1),
(1310,1001,'Diego Ribeiro Nascimento','70000000582','SP-30000685-6',NULL,'Cadastro ficticio para ambiente de testes.','11981000005','cliente06@contato.horizonte.example','06010006','Rua das Palmeiras','155',NULL,'Centro','Osasco','SP',1),
(1311,1001,'Patricia Souza Azevedo','70000000663','SP-30000822-7','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','19981000006','cliente07@contato.horizonte.example','13025007','Rua Marechal Deodoro','162',NULL,'Cambuí','Campinas','SP',1),
(1312,1001,'Andre Luiz Barbosa','70000000744','SP-30000959-8','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','13981000007','cliente08@contato.horizonte.example','11060008','Avenida dos Expedicionarios','169',NULL,'Gonzaga','Santos','SP',1),
(1313,1001,'Camila Torres Mendonca','70000000825','SP-30001096-9',NULL,'Cadastro ficticio para ambiente de testes.','11981000008','cliente09@contato.horizonte.example','13208009','Avenida Brasil','176','Apto 14','Anhangabau','Jundiai','SP',1),
(1314,1001,'Felipe Cardoso Teixeira','70000000906','SP-30001233-1','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','15981000009','cliente10@contato.horizonte.example','18035010','Rua Sao Bento','183',NULL,'Centro','Sorocaba','SP',1),
(1315,1001,'Priscila Lima Duarte','70000001040','RJ-30001370-2','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','21981000010','cliente11@contato.horizonte.example','20510011','Rua Sete de Setembro','190',NULL,'Tijuca','Rio de Janeiro','RJ',1),
(1316,1001,'Ricardo Gomes Peixoto','70000001120','MG-30001507-3',NULL,'Cadastro ficticio para ambiente de testes.','31981000011','cliente12@contato.horizonte.example','30140012','Rua Padre Roma','197',NULL,'Savassi','Belo Horizonte','MG',1),
(1317,1001,'Aline Costa Freitas','70000001201','PR-30001644-4','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','41981000012','cliente13@contato.horizonte.example','80010013','Avenida Joao Pessoa','204','Apto 15','Centro','Curitiba','PR',1),
(1318,1001,'Eduardo Mendes Campos','70000001392','SC-30001781-5','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','48981000013','cliente14@contato.horizonte.example','88010014','Rua Dr. Emilio Ribas','211',NULL,'Centro','Florianopolis','SC',1),
(1319,1001,'Natalia Rocha Vieira','70000001473','DF-30001918-6',NULL,'Cadastro ficticio para ambiente de testes.','61981000014','cliente15@contato.horizonte.example','70330015','Rua Padre Anchieta','218',NULL,'Asa Sul','Brasilia','DF',1),
(1320,1001,'Bruno Cesar Monteiro','70000001554','SP-30002055-7','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000015','cliente16@contato.horizonte.example','04110016','Rua Jose Bonifacio','225',NULL,'Vila Mariana','Sao Paulo','SP',1),
(1321,1001,'Gabriela Ferreira Lopes','70000001635','SP-30002192-8','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000016','cliente17@contato.horizonte.example','05422017','Avenida Independencia','232','Apto 16','Pinheiros','Sao Paulo','SP',1),
(1322,1001,'Vinicius Araujo Bastos','70000001716','SP-30002329-9',NULL,'Cadastro ficticio para ambiente de testes.','11981000017','cliente18@contato.horizonte.example','09020018','Rua Antonio Carlos','239',NULL,'Jardim','Santo Andre','SP',1),
(1323,1001,'Daniela Oliveira Rezende','70000001805','SP-30002466-1','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000018','cliente19@contato.horizonte.example','09710019','Rua Quinze de Novembro','246',NULL,'Centro','Sao Bernardo do Campo','SP',1),
(1324,1001,'Leandro Silva Matos','70000001988','SP-30002603-2','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000019','cliente20@contato.horizonte.example','07020020','Rua Conselheiro Moreira','253',NULL,'Vila Augusta','Guarulhos','SP',1),
(1325,1001,'Mariana Castro Nunes','70000002011','SP-30002740-3',NULL,'Cadastro ficticio para ambiente de testes.','11981000020','cliente21@contato.horizonte.example','06010021','Rua das Acacias','260','Apto 17','Centro','Osasco','SP',1),
(1326,1001,'Rafael Pinto Siqueira','70000002100','SP-30002877-4','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','19981000021','cliente22@contato.horizonte.example','13025022','Rua do Comercio','267',NULL,'Cambuí','Campinas','SP',1),
(1327,1001,'Isabela Moura Fernandes','70000002283','SP-30003014-5','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','13981000022','cliente23@contato.horizonte.example','11060023','Rua das Flores','274',NULL,'Gonzaga','Santos','SP',1),
(1328,1001,'Thiago Santos Queiroz','70000002364','SP-30003151-6',NULL,'Cadastro ficticio para ambiente de testes.','11981000023','cliente24@contato.horizonte.example','13208024','Rua Dom Pedro II','281',NULL,'Anhangabau','Jundiai','SP',1),
(1329,1001,'Carolina Dias Albuquerque','70000002445','SP-30003288-7','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','15981000024','cliente25@contato.horizonte.example','18035025','Avenida Central','288','Apto 18','Centro','Sorocaba','SP',1),
(1330,1001,'Fabio Henrique Leal','70000002526','RJ-30003425-8','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','21981000025','cliente26@contato.horizonte.example','20510026','Rua das Palmeiras','295',NULL,'Tijuca','Rio de Janeiro','RJ',1),
(1331,1001,'Leticia Ramos Guimaraes','70000002607','MG-30003562-9',NULL,'Cadastro ficticio para ambiente de testes.','31981000026','cliente27@contato.horizonte.example','30140027','Rua Marechal Deodoro','302',NULL,'Savassi','Belo Horizonte','MG',1),
(1332,1001,'Alexandre Correia Barros','70000002798','PR-30003699-1','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','41981000027','cliente28@contato.horizonte.example','80010028','Avenida dos Expedicionarios','309',NULL,'Centro','Curitiba','PR',1),
(1333,1001,'Bruna Cavalcante Reis','70000002879','SC-30003836-2','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','48981000028','cliente29@contato.horizonte.example','88010029','Avenida Brasil','316','Apto 19','Centro','Florianopolis','SC',1),
(1334,1001,'Daniel Martins Paiva','70000002950','DF-30003973-3',NULL,'Cadastro ficticio para ambiente de testes.','61981000029','cliente30@contato.horizonte.example','70330030','Rua Sao Bento','323',NULL,'Asa Sul','Brasilia','DF',1),
(1335,1001,'Simone Carvalho Brito','70000003093','SP-30004110-4','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000030','cliente31@contato.horizonte.example','04110031','Rua Sete de Setembro','330',NULL,'Vila Mariana','Sao Paulo','SP',1),
(1336,1001,'Joao Pedro Farias','70000003174','SP-30004247-5','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000031','cliente32@contato.horizonte.example','05422032','Rua Padre Roma','337',NULL,'Pinheiros','Sao Paulo','SP',1),
(1337,1001,'Amanda Nogueira Cunha','70000003255','SP-30004384-6',NULL,'Cadastro ficticio para ambiente de testes.','11981000032','cliente33@contato.horizonte.example','09020033','Avenida Joao Pessoa','344','Apto 20','Jardim','Santo Andre','SP',1),
(1338,1001,'Marcelo Fonseca Andrade','70000003336','SP-30004521-7','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000033','cliente34@contato.horizonte.example','09710034','Rua Dr. Emilio Ribas','351',NULL,'Centro','Sao Bernardo do Campo','SP',1),
(1339,1001,'Larissa Martins Xavier','70000003417','SP-30004658-8','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000034','cliente35@contato.horizonte.example','07020035','Rua Padre Anchieta','358',NULL,'Vila Augusta','Guarulhos','SP',1),
(1340,1001,'Rodrigo Pereira Neves','70000003506','SP-30004795-9',NULL,'Cadastro ficticio para ambiente de testes.','11981000035','cliente36@contato.horizonte.example','06010036','Rua Jose Bonifacio','365',NULL,'Centro','Osasco','SP',1),
(1341,1001,'Tatiane Lopes Viana','70000003689','SP-30004932-1','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','19981000036','cliente37@contato.horizonte.example','13025037','Avenida Independencia','372','Apto 21','Cambuí','Campinas','SP',1),
(1342,1001,'Murilo Gomes Batista','70000003760','SP-30005069-2','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','13981000037','cliente38@contato.horizonte.example','11060038','Rua Antonio Carlos','379',NULL,'Gonzaga','Santos','SP',1),
(1343,1001,'Vanessa Ribeiro Coelho','70000003840','SP-30005206-3',NULL,'Cadastro ficticio para ambiente de testes.','11981000038','cliente39@contato.horizonte.example','13208039','Rua Quinze de Novembro','386',NULL,'Anhangabau','Jundiai','SP',1),
(1344,1001,'Caio Teixeira Duarte','70000003921','SP-30005343-4','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','15981000039','cliente40@contato.horizonte.example','18035040','Rua Conselheiro Moreira','393',NULL,'Centro','Sorocaba','SP',1),
(1345,1001,'Sandra Regina Lopes','70000004065','RJ-30005480-5','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','21981000040','cliente41@contato.horizonte.example','20510041','Rua das Acacias','400','Apto 22','Tijuca','Rio de Janeiro','RJ',1),
(1346,1001,'Matheus Oliveira Pinto','70000004146','MG-30005617-6',NULL,'Cadastro ficticio para ambiente de testes.','31981000041','cliente42@contato.horizonte.example','30140042','Rua do Comercio','407',NULL,'Savassi','Belo Horizonte','MG',1),
(1347,1001,'Debora Campos Araujo','70000004227','PR-30005754-7','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','41981000042','cliente43@contato.horizonte.example','80010043','Rua das Flores','414',NULL,'Centro','Curitiba','PR',1),
(1348,1001,'Henrique Melo Sampaio','70000004308','SC-30005891-8','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','48981000043','cliente44@contato.horizonte.example','88010044','Rua Dom Pedro II','421',NULL,'Centro','Florianopolis','SC',1),
(1349,1001,'Livia Costa Martins','70000004499','DF-30006028-9',NULL,'Cadastro ficticio para ambiente de testes.','61981000044','cliente45@contato.horizonte.example','70330045','Avenida Central','428','Apto 23','Asa Sul','Brasilia','DF',1),
(1350,1001,'Sergio Almeida Furtado','70000004570','SP-30006165-1','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000045','cliente46@contato.horizonte.example','04110046','Rua das Palmeiras','435',NULL,'Vila Mariana','Sao Paulo','SP',1),
(1351,1001,'Elisa Barros Nascimento','70000004650','SP-30006302-2','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000046','cliente47@contato.horizonte.example','05422047','Rua Marechal Deodoro','442',NULL,'Pinheiros','Sao Paulo','SP',1),
(1352,1001,'Vitor Hugo Cardoso','70000004731','SP-30006439-3',NULL,'Cadastro ficticio para ambiente de testes.','11981000047','cliente48@contato.horizonte.example','09020048','Avenida dos Expedicionarios','449',NULL,'Jardim','Santo Andre','SP',1),
(1353,1001,'Raquel Mendes Correia','70000004812','SP-30006576-4','Proximo a uma avenida comercial','Cadastro ficticio para ambiente de testes.','11981000048','cliente49@contato.horizonte.example','09710049','Avenida Brasil','456','Apto 24','Centro','Sao Bernardo do Campo','SP',1),
(1354,1001,'Otavio Lima Pecanha','70000004901','SP-30006713-5','Proximo a uma estacao de transporte','Cadastro ficticio para ambiente de testes.','11981000049','cliente50@contato.horizonte.example','07020050','Rua Sao Bento','463',NULL,'Vila Augusta','Guarulhos','SP',1);

-- 2. CINQUENTA FORNECEDORES FICTICIOS
INSERT INTO public.fornecedores
(id_fornecedor,id_empresa,nome,produtos,cnpj_normalizado,telefone_normalizado,email,ativo)
VALUES
(1503,1001,'Nova Era Distribuidora de Componentes Eletronicos Ltda.','Telas, modulos de display e vidros frontais','42000000000131','11982000000','comercial01@fornecedor01.example',1),
(1504,1001,'TechParts Comercio de Pecas para Celulares Ltda.','Baterias, conectores e flex de carga','42000000000212','11982000001','comercial02@fornecedor02.example',1),
(1505,1001,'Central Paulista de Displays e Acessorios Ltda.','Placas auxiliares, conectores USB-C e circuitos','42000000000301','11982000002','comercial03@fornecedor03.example',1),
(1506,1001,'Sul Minas Suprimentos para Informatica Ltda.','Teclados, telas e fontes para notebooks','42000000000484','19982000003','comercial04@fornecedor04.example',1),
(1507,1001,'Prime Baterias e Componentes Mobile Ltda.','Cameras, alto-falantes e microfones','42000000000565','11982000004','comercial05@fornecedor05.example',1),
(1508,1001,'Conecta Brasil Pecas e Servicos Ltda.','Componentes para smartphones e tablets','42000000000646','21982000005','comercial06@fornecedor06.example',1),
(1509,1001,'Rede Nacional de Componentes Eletronicos Ltda.','Memorias SSD, conectores e cabos internos','42000000000727','41982000006','comercial07@fornecedor07.example',1),
(1510,1001,'Eletro Center Distribuidora Ltda.','Carregadores, fontes e adaptadores','42000000000808','61982000007','comercial08@fornecedor08.example',1),
(1511,1001,'Mundo do Reparo Atacado de Pecas Ltda.','Pecas para manutencao de celulares','42000000000999','11982000008','comercial09@fornecedor09.example',1),
(1512,1001,'Alpha Tecnologia e Suprimentos Ltda.','Componentes eletronicos e ferramentas','42000000001022','11982000009','comercial10@fornecedor10.example',1),
(1513,1001,'MaxiComp Importacao e Distribuicao Ltda.','Telas, modulos de display e vidros frontais','42000000001103','11982000010','comercial11@fornecedor11.example',1),
(1514,1001,'PontoTech Pecas e Acessorios Ltda.','Baterias, conectores e flex de carga','42000000001294','13982000011','comercial12@fornecedor12.example',1),
(1515,1001,'Digital Parts Comercio Atacadista Ltda.','Placas auxiliares, conectores USB-C e circuitos','42000000001375','15982000012','comercial13@fornecedor13.example',1),
(1516,1001,'MasterCell Componentes Ltda.','Teclados, telas e fontes para notebooks','42000000001456','31982000013','comercial14@fornecedor14.example',1),
(1517,1001,'ViaTech Distribuidora de Informatica Ltda.','Cameras, alto-falantes e microfones','42000000001537','48982000014','comercial15@fornecedor15.example',1),
(1518,1001,'Rota dos Displays Comercio Ltda.','Componentes para smartphones e tablets','42000000001618','11982000015','comercial16@fornecedor16.example',1),
(1519,1001,'InovaFix Pecas Tecnicas Ltda.','Memorias SSD, conectores e cabos internos','42000000001707','11982000016','comercial17@fornecedor17.example',1),
(1520,1001,'Comercial Horizonte de Componentes Ltda.','Carregadores, fontes e adaptadores','42000000001880','11982000017','comercial18@fornecedor18.example',1),
(1521,1001,'BrasParts Atacado de Eletronicos Ltda.','Pecas para manutencao de celulares','42000000001960','19982000018','comercial19@fornecedor19.example',1),
(1522,1001,'ProConnect Suprimentos Tecnicos Ltda.','Componentes eletronicos e ferramentas','42000000002002','11982000019','comercial20@fornecedor20.example',1),
(1523,1001,'Byte Center Componentes para Notebooks Ltda.','Telas, modulos de display e vidros frontais','42000000002185','21982000020','comercial21@fornecedor21.example',1),
(1524,1001,'SmartLine Pecas para Smartphones Ltda.','Baterias, conectores e flex de carga','42000000002266','41982000021','comercial22@fornecedor22.example',1),
(1525,1001,'EletroMais Distribuidora Ltda.','Placas auxiliares, conectores USB-C e circuitos','42000000002347','61982000022','comercial23@fornecedor23.example',1),
(1526,1001,'CompuNorte Suprimentos de Informatica Ltda.','Teclados, telas e fontes para notebooks','42000000002428','11982000023','comercial24@fornecedor24.example',1),
(1527,1001,'Universal Flex e Conectores Ltda.','Cameras, alto-falantes e microfones','42000000002509','11982000024','comercial25@fornecedor25.example',1),
(1528,1001,'GigaTech Componentes Ltda.','Componentes para smartphones e tablets','42000000002690','11982000025','comercial26@fornecedor26.example',1),
(1529,1001,'TecnoVale Distribuidora de Pecas Ltda.','Memorias SSD, conectores e cabos internos','42000000002770','13982000026','comercial27@fornecedor27.example',1),
(1530,1001,'Pecas & Placas Comercio Tecnico Ltda.','Carregadores, fontes e adaptadores','42000000002851','15982000027','comercial28@fornecedor28.example',1),
(1531,1001,'Nexum Importadora de Eletronicos Ltda.','Pecas para manutencao de celulares','42000000002932','31982000028','comercial29@fornecedor29.example',1),
(1532,1001,'Oficina Supply Atacado Ltda.','Componentes eletronicos e ferramentas','42000000003076','48982000029','comercial30@fornecedor30.example',1),
(1533,1001,'Distribuidora Paulista de Baterias Ltda.','Telas, modulos de display e vidros frontais','42000000003157','11982000030','comercial31@fornecedor31.example',1),
(1534,1001,'MobiCore Componentes Mobile Ltda.','Baterias, conectores e flex de carga','42000000003238','11982000031','comercial32@fornecedor32.example',1),
(1535,1001,'SulTech Pecas e Acessorios Ltda.','Placas auxiliares, conectores USB-C e circuitos','42000000003319','11982000032','comercial33@fornecedor33.example',1),
(1536,1001,'Pecas Online Comercio Atacadista Ltda.','Teclados, telas e fontes para notebooks','42000000003408','19982000033','comercial34@fornecedor34.example',1),
(1537,1001,'EletroSmart Importacao Ltda.','Cameras, alto-falantes e microfones','42000000003580','11982000034','comercial35@fornecedor35.example',1),
(1538,1001,'K2 Componentes para Assistencia Tecnica Ltda.','Componentes para smartphones e tablets','42000000003661','21982000035','comercial36@fornecedor36.example',1),
(1539,1001,'Planeta Tech Distribuidora Ltda.','Memorias SSD, conectores e cabos internos','42000000003742','41982000036','comercial37@fornecedor37.example',1),
(1540,1001,'Conector Express Comercio Ltda.','Carregadores, fontes e adaptadores','42000000003823','61982000037','comercial38@fornecedor38.example',1),
(1541,1001,'Triade Suprimentos Eletronicos Ltda.','Pecas para manutencao de celulares','42000000003904','11982000038','comercial39@fornecedor39.example',1),
(1542,1001,'RealParts Componentes e Acessorios Ltda.','Componentes eletronicos e ferramentas','42000000004048','11982000039','comercial40@fornecedor40.example',1),
(1543,1001,'Focus Tech Distribuidora Ltda.','Telas, modulos de display e vidros frontais','42000000004129','11982000040','comercial41@fornecedor41.example',1),
(1544,1001,'Inova Mobile Pecas Ltda.','Baterias, conectores e flex de carga','42000000004200','13982000041','comercial42@fornecedor42.example',1),
(1545,1001,'MegaByte Suprimentos Tecnicos Ltda.','Placas auxiliares, conectores USB-C e circuitos','42000000004390','15982000042','comercial43@fornecedor43.example',1),
(1546,1001,'ProDisplay Comercio de Telas Ltda.','Teclados, telas e fontes para notebooks','42000000004471','31982000043','comercial44@fornecedor44.example',1),
(1547,1001,'Solucoes em Reparo Brasil Ltda.','Cameras, alto-falantes e microfones','42000000004552','48982000044','comercial45@fornecedor45.example',1),
(1548,1001,'Via Digital Componentes Ltda.','Componentes para smartphones e tablets','42000000004633','11982000045','comercial46@fornecedor46.example',1),
(1549,1001,'TopCell Distribuidora Atacadista Ltda.','Memorias SSD, conectores e cabos internos','42000000004714','11982000046','comercial47@fornecedor47.example',1),
(1550,1001,'Onix Parts Comercio de Eletronicos Ltda.','Carregadores, fontes e adaptadores','42000000004803','11982000047','comercial48@fornecedor48.example',1),
(1551,1001,'Matriz Tech Suprimentos Ltda.','Pecas para manutencao de celulares','42000000004986','19982000048','comercial49@fornecedor49.example',1),
(1552,1001,'Leste Oeste Componentes Ltda.','Componentes eletronicos e ferramentas','42000000005010','11982000049','comercial50@fornecedor50.example',1);

-- 3. CINQUENTA PECAS COM ESTOQUE COERENTE COM AS OS
INSERT INTO public.itens_estoque
(id_peca,id_empresa,id_fornecedor,nome,categoria,sku,saldo_fisico,saldo_reservado,estoque_minimo,custo_unitario,preco_venda,ativo)
VALUES
(1609,1001,1503,'Display AMOLED Samsung Galaxy A54','Telas','TEL-SAM-A54',4,0,2,285.00,489.90,1),
(1610,1001,1504,'Bateria compatível Apple iPhone 12','Baterias','BAT-APL-IP12',4,0,2,118.00,219.90,1),
(1611,1001,1505,'Flex do conector de carga Motorola Moto G84','Flex','FLX-MOT-G84',4,0,2,72.00,139.90,1),
(1612,1001,1506,'Placa sub-board USB-C Xiaomi Redmi Note 12','Placas','PCB-XIA-RN12',4,0,2,94.00,179.90,1),
(1613,1001,1507,'Display LCD Samsung Galaxy A32','Telas','TEL-SAM-A32',4,0,2,188.00,329.90,1),
(1614,1001,1508,'Bateria Apple iPhone 13','Baterias','BAT-APL-IP13',4,0,2,148.00,269.90,1),
(1615,1001,1509,'Alto-falante auricular Samsung Galaxy S21 FE','Audio','AUD-SAM-S21FE',4,0,2,38.00,89.90,1),
(1616,1001,1510,'Camera traseira Motorola Edge 30','Cameras','CAM-MOT-EDGE30',4,0,2,137.00,249.90,1),
(1617,1001,1511,'Conector de carga USB-C Poco X5 Pro','Conectores','CON-XIA-PX5',4,0,2,34.00,79.90,1),
(1618,1001,1512,'Display incell Apple iPhone XR','Telas','TEL-APL-XR',4,0,2,164.00,299.90,1),
(1619,1001,1513,'Bateria Samsung Galaxy A23','Baterias','BAT-SAM-A23',4,0,2,82.00,159.90,1),
(1620,1001,1514,'Flex power Motorola Moto G60','Flex','FLX-MOT-G60',4,0,2,49.00,99.90,1),
(1621,1001,1515,'Camera frontal Xiaomi Redmi Note 11','Cameras','CAM-XIA-RN11',4,0,2,61.00,119.90,1),
(1622,1001,1516,'Microfone inferior Apple iPhone 11','Audio','MIC-APL-IP11',4,0,2,35.00,74.90,1),
(1623,1001,1517,'Display Samsung Galaxy A34','Telas','TEL-SAM-A34-D2',4,0,2,210.00,379.90,1),
(1624,1001,1518,'Teclado ABNT2 Lenovo IdeaPad 3','Teclados','TEC-LEN-IP3',5,1,2,96.00,189.90,1),
(1625,1001,1519,'Bateria interna Dell Inspiron 15 3000','Baterias','BAT-DEL-I15',5,1,2,168.00,299.90,1),
(1626,1001,1520,'Cooler de refrigeracao Acer Aspire 5','Refrigeracao','COL-ACE-A5',5,1,2,74.00,139.90,1),
(1627,1001,1521,'SSD SATA 480 GB Kingston','Armazenamento','SSD-KIN-480',5,1,2,142.00,229.90,1),
(1628,1001,1522,'Fonte 65 W USB-C Dell Latitude','Carregadores','FNT-DEL-65W',5,1,2,162.00,289.90,1),
(1629,1001,1523,'Tela 15.6 HD Lenovo V15','Telas','TEL-LEN-V15',5,1,2,248.00,429.90,1),
(1630,1001,1524,'Conector DC Jack Acer Aspire 3','Conectores','DCJ-ACE-A3',5,1,2,31.00,69.90,1),
(1631,1001,1525,'Memoria RAM DDR4 8 GB Crucial','Memorias','RAM-CRU-8G',5,1,2,99.00,169.90,1),
(1632,1001,1526,'Touchpad Asus VivoBook X515','Perifericos','TPD-ASU-X515',5,1,2,84.00,159.90,1),
(1633,1001,1527,'Bateria Lenovo ThinkPad T480','Baterias','BAT-LEN-T480',5,1,2,182.00,319.90,1),
(1634,1001,1528,'Display iPad 9a geracao','Telas','TEL-APL-IPAD9',5,1,2,335.00,559.90,1),
(1635,1001,1529,'Bateria Samsung Galaxy Tab A8','Baterias','BAT-SAM-TABA8',5,1,2,136.00,249.90,1),
(1636,1001,1530,'Conector de carga USB-C Motorola Tab G70','Conectores','CON-MOT-TABG70',5,1,2,48.00,99.90,1),
(1637,1001,1531,'Camera traseira iPad 8a geracao','Cameras','CAM-APL-IPAD8',5,1,2,122.00,219.90,1),
(1638,1001,1532,'Alto-falante Samsung Galaxy Tab S6 Lite','Audio','AUD-SAM-TABS6',5,1,2,67.00,129.90,1),
(1639,1001,1533,'Bateria Apple Watch Series 6','Baterias','BAT-APL-AW6',0,0,2,126.00,229.90,1),
(1640,1001,1534,'Display AMOLED Samsung Galaxy Watch 4','Telas','TEL-SAM-W4',0,0,2,235.00,399.90,1),
(1641,1001,1535,'Pulseira e conjunto de encaixe Xiaomi Mi Band 7','Acessorios','ACC-XIA-MB7',0,0,2,19.00,49.90,1),
(1642,1001,1536,'Botao lateral Apple Watch SE','Botoes','BTN-APL-AWSE',0,0,2,42.00,89.90,1),
(1643,1001,1537,'Flex de carga Samsung Galaxy Watch Active 2','Flex','FLX-SAM-WA2',0,0,2,61.00,119.90,1),
(1644,1001,1538,'Joystick analogico controle DualSense PS5','Controles','JOY-SON-DS5',0,0,2,39.00,89.90,1),
(1645,1001,1539,'HDMI port Xbox Series S','Conectores','HDM-MIC-XSS',0,0,2,75.00,139.90,1),
(1646,1001,1540,'Ventoinha interna PlayStation 4 Slim','Refrigeracao','FAN-SON-PS4S',0,0,2,86.00,159.90,1),
(1647,1001,1541,'Fonte interna Nintendo Switch','Fontes','FNT-NIN-SW',0,0,2,112.00,199.90,1),
(1648,1001,1542,'Leitor Blu-ray PlayStation 4 Pro','Leitores','LEI-SON-PS4P',0,0,2,158.00,279.90,1),
(1649,1001,1543,'Teclado chiclet Acer Aspire 5 A515','Teclados','TEC-ACE-A515',4,0,2,108.00,199.90,1),
(1650,1001,1544,'Webcam integrada Dell Vostro 15','Cameras','WEB-DEL-V15',4,0,2,78.00,149.90,1),
(1651,1001,1545,'Cabo flat de video Lenovo IdeaPad S145','Cabos','FLT-LEN-S145',4,0,2,41.00,89.90,1),
(1652,1001,1546,'Placa auxiliar de carga Samsung Galaxy A52','Placas','PCB-SAM-A52',4,0,2,69.00,129.90,1),
(1653,1001,1547,'Bateria Motorola Moto G52','Baterias','BAT-MOT-G52',4,0,2,79.00,149.90,1),
(1654,1001,1548,'Conjunto de cameras Xiaomi Redmi Note 10','Cameras','CAM-XIA-RN10',4,0,2,109.00,199.90,1),
(1655,1001,1549,'Display Apple iPhone 11 Pro','Telas','TEL-APL-11P',4,0,2,378.00,619.90,1),
(1656,1001,1550,'Conector de audio P2 Dell Inspiron 14','Audio','AUD-DEL-I14',4,0,2,37.00,79.90,1),
(1657,1001,1551,'Carregador 45 W USB-C Lenovo','Carregadores','FNT-LEN-45W',4,0,2,124.00,219.90,1),
(1658,1001,1552,'SSD NVMe 1 TB WD Blue','Armazenamento','SSD-WD-1TB',4,0,2,288.00,429.90,1);

-- 4. CINQUENTA ORDENS DE SERVICO: 15 concluidas, 15 em atendimento,
--    10 aguardando pecas, 4 abertas, 3 em orcamento e 3 aprovadas.
INSERT INTO public.ordens_servico
(id_os,id_empresa,numero_os,id_cliente,id_criador,status,equipamento_tipo,equipamento_marca,equipamento_modelo,equipamento_identificador,relato,garantia,os_garantia_origem_id,tipo_documento,prioridade,id_tecnico_responsavel,prazo_garantia_dias,condicoes_equipamento,acessorios,observacoes_tecnico,local_atendimento,data_aprovacao,data_agendamento,data_fim_garantia,termo_garantia,assinatura_cliente_url,subtotal,valor_mao_de_obra,valor_pecas,desconto_percentual,valor_desconto,valor_liquido,aberta_em,concluida_em,motivo_cancelamento)
VALUES
(1705,1001,2026005,1305,1101,'Concluída','Smartphone','Samsung','Galaxy A54','HZ-SAM-00001','Cliente relata que o equipamento nao reconhece o carregador e precisa movimentar o cabo para iniciar a carga.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Carregador e cabo','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-02 09:10:00','2026-10-03 09:10:00','2027-01-01',NULL,NULL,549.90,60.00,489.90,0.00,0.00,549.90,'2026-10-01 09:10:00','2026-10-03 09:10:00',NULL),
(1706,1001,2026006,1306,1101,'Concluída','Smartphone','Apple','iPhone 12','HZ-APP-00002','Equipamento nao liga; cliente informa que a falha comecou apos oscilacao de energia.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Capa protetora','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-03 10:20:00','2026-10-04 10:20:00','2027-01-03',NULL,NULL,339.90,120.00,219.90,0.00,0.00,339.90,'2026-10-02 10:20:00','2026-10-05 10:20:00',NULL),
(1707,1001,2026007,1307,1101,'Concluída','Smartphone','Motorola','Moto G84','HZ-MOT-00003','Alto-falante apresenta chiado e volume irregular durante chamadas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Fonte de alimentacao','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-04 11:30:00','2026-10-05 11:30:00','2027-01-05',NULL,NULL,229.90,90.00,139.90,0.00,0.00,229.90,'2026-10-03 11:30:00','2026-10-07 11:30:00',NULL),
(1708,1001,2026008,1308,1101,'Concluída','Smartphone','Xiaomi','Redmi Note 12','HZ-XIA-00004','Aparelho reinicia durante o uso e apresenta aquecimento acima do normal.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Sem acessorios','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-05 12:40:00','2026-10-06 12:40:00','2027-01-07',NULL,NULL,239.90,60.00,179.90,0.00,0.00,239.90,'2026-10-04 12:40:00','2026-10-09 12:40:00',NULL),
(1709,1001,2026009,1309,1101,'Concluída','Smartphone','Samsung','Galaxy A32','HZ-SAM-00005','Notebook apresenta temperatura elevada e ruido incomum na ventoinha.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Cabo USB','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-06 13:10:00','2026-10-07 13:10:00','2027-01-05',NULL,NULL,449.90,120.00,329.90,0.00,0.00,449.90,'2026-10-05 13:10:00','2026-10-07 13:10:00',NULL),
(1710,1001,2026010,1310,1101,'Concluída','Smartphone','Apple','iPhone 13','HZ-APP-00006','Tela apresenta manchas e falhas de imagem apos queda acidental.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Carregador e cabo','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-07 14:20:00','2026-10-08 14:20:00','2027-01-07',NULL,NULL,359.90,90.00,269.90,0.00,0.00,359.90,'2026-10-06 14:20:00','2026-10-09 14:20:00',NULL),
(1711,1001,2026011,1311,1101,'Concluída','Smartphone','Samsung','Galaxy S21 FE','HZ-SAM-00007','Camera apresenta foco instavel e imagens com manchas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Capa protetora','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-08 15:30:00','2026-10-09 15:30:00','2027-01-09',NULL,NULL,149.90,60.00,89.90,0.00,0.00,149.90,'2026-10-07 15:30:00','2026-10-11 15:30:00',NULL),
(1712,1001,2026012,1312,1101,'Concluída','Smartphone','Motorola','Edge 30','HZ-MOT-00008','Touchscreen nao responde em parte da area e apresenta toques involuntarios.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Fonte de alimentacao','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-09 16:40:00','2026-10-10 16:40:00','2027-01-11',NULL,NULL,369.90,120.00,249.90,0.00,0.00,369.90,'2026-10-08 16:40:00','2026-10-13 16:40:00',NULL),
(1713,1001,2026013,1313,1101,'Concluída','Smartphone','Xiaomi','Poco X5 Pro','HZ-XIA-00009','Conector de carga apresenta folga e intermitencia na transferencia de energia.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Sem acessorios','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-10 09:10:00','2026-10-11 09:10:00','2027-01-09',NULL,NULL,169.90,90.00,79.90,0.00,0.00,169.90,'2026-10-09 09:10:00','2026-10-11 09:10:00',NULL),
(1714,1001,2026014,1314,1101,'Concluída','Smartphone','Apple','iPhone XR','HZ-APP-00010','Dispositivo nao reconhece armazenamento e apresenta lentidao na inicializacao.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Cabo USB','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-11 10:20:00','2026-10-12 10:20:00','2027-01-11',NULL,NULL,359.90,60.00,299.90,0.00,0.00,359.90,'2026-10-10 10:20:00','2026-10-13 10:20:00',NULL),
(1715,1001,2026015,1315,1101,'Concluída','Smartphone','Samsung','Galaxy A23','HZ-SAM-00011','Bateria apresenta autonomia reduzida e descarrega mesmo em modo de espera.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Carregador e cabo','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-12 11:30:00','2026-10-13 11:30:00','2027-01-13',NULL,NULL,279.90,120.00,159.90,0.00,0.00,279.90,'2026-10-11 11:30:00','2026-10-15 11:30:00',NULL),
(1716,1001,2026016,1316,1101,'Concluída','Smartphone','Motorola','Moto G60','HZ-MOT-00012','Teclado possui teclas sem resposta e falha intermitente durante a digitacao.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Capa protetora','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-13 12:40:00','2026-10-14 12:40:00','2027-01-15',NULL,NULL,189.90,90.00,99.90,0.00,0.00,189.90,'2026-10-12 12:40:00','2026-10-17 12:40:00',NULL),
(1717,1001,2026017,1317,1101,'Concluída','Smartphone','Xiaomi','Redmi Note 11','HZ-XIA-00013','Cliente relata que o equipamento nao reconhece o carregador e precisa movimentar o cabo para iniciar a carga.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Fonte de alimentacao','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-14 13:10:00','2026-10-15 13:10:00','2027-01-13',NULL,NULL,179.90,60.00,119.90,0.00,0.00,179.90,'2026-10-13 13:10:00','2026-10-15 13:10:00',NULL),
(1718,1001,2026018,1318,1101,'Concluída','Smartphone','Apple','iPhone 11','HZ-APP-00014','Equipamento nao liga; cliente informa que a falha comecou apos oscilacao de energia.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Sem acessorios','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-15 14:20:00','2026-10-16 14:20:00','2027-01-15',NULL,NULL,194.90,120.00,74.90,0.00,0.00,194.90,'2026-10-14 14:20:00','2026-10-17 14:20:00',NULL),
(1719,1001,2026019,1319,1101,'Concluída','Smartphone','Samsung','Galaxy A34','HZ-SAM-00015','Alto-falante apresenta chiado e volume irregular durante chamadas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Cabo USB','Reparo executado e testes funcionais aprovados.','Bancada tecnica - unidade principal','2026-10-16 15:30:00','2026-10-17 15:30:00','2027-01-17',NULL,NULL,469.90,90.00,379.90,0.00,0.00,469.90,'2026-10-15 15:30:00','2026-10-19 15:30:00',NULL),
(1720,1001,2026020,1320,1101,'Em Atendimento','Notebook','Lenovo','IdeaPad 3','HZ-LEN-00016','Aparelho reinicia durante o uso e apresenta aquecimento acima do normal.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal','2026-10-17 16:40:00','2026-10-18 16:40:00',NULL,NULL,NULL,249.90,60.00,189.90,0.00,0.00,249.90,'2026-10-16 16:40:00',NULL,NULL),
(1721,1001,2026021,1321,1101,'Em Atendimento','Notebook','Dell','Inspiron 15 3000','HZ-DEL-00017','Notebook apresenta temperatura elevada e ruido incomum na ventoinha.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Capa protetora',NULL,'Bancada tecnica - unidade principal','2026-10-18 09:10:00','2026-10-19 09:10:00',NULL,NULL,NULL,419.90,120.00,299.90,0.00,0.00,419.90,'2026-10-17 09:10:00',NULL,NULL),
(1722,1001,2026022,1322,1101,'Em Atendimento','Notebook','Acer','Aspire 5','HZ-ACE-00018','Tela apresenta manchas e falhas de imagem apos queda acidental.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal','2026-10-19 10:20:00','2026-10-20 10:20:00',NULL,NULL,NULL,229.90,90.00,139.90,0.00,0.00,229.90,'2026-10-18 10:20:00',NULL,NULL),
(1723,1001,2026023,1323,1101,'Em Atendimento','Notebook','Lenovo','ThinkPad E14','HZ-LEN-00019','Camera apresenta foco instavel e imagens com manchas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Sem acessorios',NULL,'Bancada tecnica - unidade principal','2026-10-20 11:30:00','2026-10-21 11:30:00',NULL,NULL,NULL,289.90,60.00,229.90,0.00,0.00,289.90,'2026-10-19 11:30:00',NULL,NULL),
(1724,1001,2026024,1324,1101,'Em Atendimento','Notebook','Dell','Latitude 5420','HZ-DEL-00020','Touchscreen nao responde em parte da area e apresenta toques involuntarios.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Cabo USB',NULL,'Bancada tecnica - unidade principal','2026-10-21 12:40:00','2026-10-22 12:40:00',NULL,NULL,NULL,409.90,120.00,289.90,0.00,0.00,409.90,'2026-10-20 12:40:00',NULL,NULL),
(1725,1001,2026025,1325,1101,'Em Atendimento','Notebook','Lenovo','V15','HZ-LEN-00021','Conector de carga apresenta folga e intermitencia na transferencia de energia.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal','2026-10-22 13:10:00','2026-10-23 13:10:00',NULL,NULL,NULL,519.90,90.00,429.90,0.00,0.00,519.90,'2026-10-21 13:10:00',NULL,NULL),
(1726,1001,2026026,1326,1101,'Em Atendimento','Notebook','Acer','Aspire 3','HZ-ACE-00022','Dispositivo nao reconhece armazenamento e apresenta lentidao na inicializacao.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Capa protetora',NULL,'Bancada tecnica - unidade principal','2026-10-23 14:20:00','2026-10-24 14:20:00',NULL,NULL,NULL,129.90,60.00,69.90,0.00,0.00,129.90,'2026-10-22 14:20:00',NULL,NULL),
(1727,1001,2026027,1327,1101,'Em Atendimento','Notebook','Asus','VivoBook 15','HZ-ASU-00023','Bateria apresenta autonomia reduzida e descarrega mesmo em modo de espera.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal','2026-10-24 15:30:00','2026-10-25 15:30:00',NULL,NULL,NULL,289.90,120.00,169.90,0.00,0.00,289.90,'2026-10-23 15:30:00',NULL,NULL),
(1728,1001,2026028,1328,1101,'Em Atendimento','Notebook','Asus','VivoBook X515','HZ-ASU-00024','Teclado possui teclas sem resposta e falha intermitente durante a digitacao.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Sem acessorios',NULL,'Bancada tecnica - unidade principal','2026-10-25 16:40:00','2026-10-26 16:40:00',NULL,NULL,NULL,249.90,90.00,159.90,0.00,0.00,249.90,'2026-10-24 16:40:00',NULL,NULL),
(1729,1001,2026029,1329,1101,'Em Atendimento','Notebook','Lenovo','ThinkPad T480','HZ-LEN-00025','Cliente relata que o equipamento nao reconhece o carregador e precisa movimentar o cabo para iniciar a carga.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Cabo USB',NULL,'Bancada tecnica - unidade principal','2026-10-26 09:10:00','2026-10-27 09:10:00',NULL,NULL,NULL,379.90,60.00,319.90,0.00,0.00,379.90,'2026-10-25 09:10:00',NULL,NULL),
(1730,1001,2026030,1330,1101,'Em Atendimento','Tablet','Apple','iPad 9','HZ-APP-00026','Equipamento nao liga; cliente informa que a falha comecou apos oscilacao de energia.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal','2026-10-27 10:20:00','2026-10-28 10:20:00',NULL,NULL,NULL,679.90,120.00,559.90,0.00,0.00,679.90,'2026-10-26 10:20:00',NULL,NULL),
(1731,1001,2026031,1331,1101,'Em Atendimento','Tablet','Samsung','Galaxy Tab A8','HZ-SAM-00027','Alto-falante apresenta chiado e volume irregular durante chamadas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Capa protetora',NULL,'Bancada tecnica - unidade principal','2026-10-28 11:30:00','2026-10-29 11:30:00',NULL,NULL,NULL,339.90,90.00,249.90,0.00,0.00,339.90,'2026-10-27 11:30:00',NULL,NULL),
(1732,1001,2026032,1332,1101,'Em Atendimento','Tablet','Motorola','Tab G70','HZ-MOT-00028','Aparelho reinicia durante o uso e apresenta aquecimento acima do normal.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal','2026-10-29 12:40:00','2026-10-30 12:40:00',NULL,NULL,NULL,159.90,60.00,99.90,0.00,0.00,159.90,'2026-10-28 12:40:00',NULL,NULL),
(1733,1001,2026033,1333,1101,'Em Atendimento','Tablet','Apple','iPad 8','HZ-APP-00029','Notebook apresenta temperatura elevada e ruido incomum na ventoinha.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Sem acessorios',NULL,'Bancada tecnica - unidade principal','2026-10-30 13:10:00','2026-10-31 13:10:00',NULL,NULL,NULL,339.90,120.00,219.90,0.00,0.00,339.90,'2026-10-29 13:10:00',NULL,NULL),
(1734,1001,2026034,1334,1101,'Em Atendimento','Tablet','Samsung','Tab S6 Lite','HZ-SAM-00030','Tela apresenta manchas e falhas de imagem apos queda acidental.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Cabo USB',NULL,'Bancada tecnica - unidade principal','2026-10-31 14:20:00','2026-11-01 14:20:00',NULL,NULL,NULL,219.90,90.00,129.90,0.00,0.00,219.90,'2026-10-30 14:20:00',NULL,NULL),
(1735,1001,2026035,1335,1101,'Aguardando Peças','Smartwatch','Apple','Watch Series 6','HZ-APP-00031','Camera apresenta foco instavel e imagens com manchas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal','2026-11-01 15:30:00','2026-11-02 15:30:00',NULL,NULL,NULL,289.90,60.00,229.90,0.00,0.00,289.90,'2026-10-31 15:30:00',NULL,NULL),
(1736,1001,2026036,1336,1101,'Aguardando Peças','Smartwatch','Samsung','Galaxy Watch 4','HZ-SAM-00032','Touchscreen nao responde em parte da area e apresenta toques involuntarios.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Capa protetora',NULL,'Bancada tecnica - unidade principal','2026-11-02 16:40:00','2026-11-03 16:40:00',NULL,NULL,NULL,519.90,120.00,399.90,0.00,0.00,519.90,'2026-11-01 16:40:00',NULL,NULL),
(1737,1001,2026037,1337,1101,'Aguardando Peças','Smartwatch','Xiaomi','Mi Band 7','HZ-XIA-00033','Conector de carga apresenta folga e intermitencia na transferencia de energia.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal','2026-11-03 09:10:00','2026-11-04 09:10:00',NULL,NULL,NULL,139.90,90.00,49.90,0.00,0.00,139.90,'2026-11-02 09:10:00',NULL,NULL),
(1738,1001,2026038,1338,1101,'Aguardando Peças','Smartwatch','Apple','Watch SE','HZ-APP-00034','Dispositivo nao reconhece armazenamento e apresenta lentidao na inicializacao.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Sem acessorios',NULL,'Bancada tecnica - unidade principal','2026-11-04 10:20:00','2026-11-05 10:20:00',NULL,NULL,NULL,149.90,60.00,89.90,0.00,0.00,149.90,'2026-11-03 10:20:00',NULL,NULL),
(1739,1001,2026039,1339,1101,'Aguardando Peças','Smartwatch','Samsung','Watch Active 2','HZ-SAM-00035','Bateria apresenta autonomia reduzida e descarrega mesmo em modo de espera.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Cabo USB',NULL,'Bancada tecnica - unidade principal','2026-11-05 11:30:00','2026-11-06 11:30:00',NULL,NULL,NULL,239.90,120.00,119.90,0.00,0.00,239.90,'2026-11-04 11:30:00',NULL,NULL),
(1740,1001,2026040,1340,1101,'Aguardando Peças','Console','Sony','DualSense PS5','HZ-SON-00036','Teclado possui teclas sem resposta e falha intermitente durante a digitacao.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal','2026-11-06 12:40:00','2026-11-07 12:40:00',NULL,NULL,NULL,179.90,90.00,89.90,0.00,0.00,179.90,'2026-11-05 12:40:00',NULL,NULL),
(1741,1001,2026041,1341,1101,'Aguardando Peças','Console','Microsoft','Xbox Series S','HZ-MIC-00037','Cliente relata que o equipamento nao reconhece o carregador e precisa movimentar o cabo para iniciar a carga.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Capa protetora',NULL,'Bancada tecnica - unidade principal','2026-11-07 13:10:00','2026-11-08 13:10:00',NULL,NULL,NULL,199.90,60.00,139.90,0.00,0.00,199.90,'2026-11-06 13:10:00',NULL,NULL),
(1742,1001,2026042,1342,1101,'Aguardando Peças','Console','Sony','PlayStation 4 Slim','HZ-SON-00038','Equipamento nao liga; cliente informa que a falha comecou apos oscilacao de energia.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal','2026-11-08 14:20:00','2026-11-09 14:20:00',NULL,NULL,NULL,279.90,120.00,159.90,0.00,0.00,279.90,'2026-11-07 14:20:00',NULL,NULL),
(1743,1001,2026043,1343,1101,'Aguardando Peças','Console','Nintendo','Switch','HZ-NIN-00039','Alto-falante apresenta chiado e volume irregular durante chamadas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Sem acessorios',NULL,'Bancada tecnica - unidade principal','2026-11-09 15:30:00','2026-11-10 15:30:00',NULL,NULL,NULL,289.90,90.00,199.90,0.00,0.00,289.90,'2026-11-08 15:30:00',NULL,NULL),
(1744,1001,2026044,1344,1101,'Aguardando Peças','Console','Sony','PlayStation 4 Pro','HZ-SON-00040','Aparelho reinicia durante o uso e apresenta aquecimento acima do normal.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Cabo USB',NULL,'Bancada tecnica - unidade principal','2026-11-10 16:40:00','2026-11-11 16:40:00',NULL,NULL,NULL,339.90,60.00,279.90,0.00,0.00,339.90,'2026-11-09 16:40:00',NULL,NULL),
(1745,1001,2026045,1345,1101,'Aberta','Notebook','Acer','Aspire 5 A515','HZ-ACE-00041','Notebook apresenta temperatura elevada e ruido incomum na ventoinha.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,319.90,120.00,199.90,0.00,0.00,319.90,'2026-11-10 09:10:00',NULL,NULL),
(1746,1001,2026046,1346,1101,'Aberta','Notebook','Dell','Vostro 15','HZ-DEL-00042','Tela apresenta manchas e falhas de imagem apos queda acidental.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Capa protetora',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,239.90,90.00,149.90,0.00,0.00,239.90,'2026-11-11 10:20:00',NULL,NULL),
(1747,1001,2026047,1347,1101,'Aberta','Notebook','Lenovo','IdeaPad S145','HZ-LEN-00043','Camera apresenta foco instavel e imagens com manchas.',0,NULL,'OS','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,149.90,60.00,89.90,0.00,0.00,149.90,'2026-11-12 11:30:00',NULL,NULL),
(1748,1001,2026048,1348,1101,'Aberta','Smartphone','Samsung','Galaxy A52','HZ-SAM-00044','Touchscreen nao responde em parte da area e apresenta toques involuntarios.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Sem acessorios',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,249.90,120.00,129.90,0.00,0.00,249.90,'2026-11-13 12:40:00',NULL,NULL),
(1749,1001,2026049,1349,1101,'Em Orçamento','Smartphone','Motorola','Moto G52','HZ-MOT-00045','Conector de carga apresenta folga e intermitencia na transferencia de energia.',0,NULL,'Orçamento','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Cabo USB',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,239.90,90.00,149.90,0.00,0.00,239.90,'2026-11-14 13:10:00',NULL,NULL),
(1750,1001,2026050,1350,1101,'Em Orçamento','Smartphone','Xiaomi','Redmi Note 10','HZ-XIA-00046','Dispositivo nao reconhece armazenamento e apresenta lentidao na inicializacao.',0,NULL,'Orçamento','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Carregador e cabo',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,259.90,60.00,199.90,0.00,0.00,259.90,'2026-11-15 14:20:00',NULL,NULL),
(1751,1001,2026051,1351,1101,'Em Orçamento','Smartphone','Apple','iPhone 11 Pro','HZ-APP-00047','Bateria apresenta autonomia reduzida e descarrega mesmo em modo de espera.',0,NULL,'Orçamento','Alta',1201,90,'Tela sem trincas aparentes; equipamento recebido para diagnostico em bancada.','Capa protetora',NULL,'Bancada tecnica - unidade principal',NULL,NULL,NULL,NULL,NULL,739.90,120.00,619.90,0.00,0.00,739.90,'2026-11-16 15:30:00',NULL,NULL),
(1752,1001,2026052,1352,1101,'Aprovada','Notebook','Dell','Inspiron 14','HZ-DEL-00048','Teclado possui teclas sem resposta e falha intermitente durante a digitacao.',0,NULL,'OS','Média',1202,90,'Conjunto externo em bom estado, com marcas leves de uso cotidiano.','Fonte de alimentacao',NULL,'Bancada tecnica - unidade principal','2026-11-18 16:40:00','2026-11-19 16:40:00',NULL,NULL,NULL,169.90,90.00,79.90,0.00,0.00,169.90,'2026-11-17 16:40:00',NULL,NULL),
(1753,1001,2026053,1353,1101,'Aprovada','Notebook','Lenovo','ThinkBook 14','HZ-LEN-00049','Cliente relata que o equipamento nao reconhece o carregador e precisa movimentar o cabo para iniciar a carga.',0,NULL,'OS','Baixa',1201,90,'Equipamento recebido com sinais normais de uso e sem danos adicionais aparentes.','Sem acessorios',NULL,'Bancada tecnica - unidade principal','2026-11-19 09:10:00','2026-11-20 09:10:00',NULL,NULL,NULL,279.90,60.00,219.90,0.00,0.00,279.90,'2026-11-18 09:10:00',NULL,NULL),
(1754,1001,2026054,1354,1101,'Aprovada','Notebook','Acer','Aspire 7','HZ-ACE-00050','Equipamento nao liga; cliente informa que a falha comecou apos oscilacao de energia.',0,NULL,'OS','Urgente',1202,90,'Carcaca apresenta pequenos riscos; acessorios conferidos no recebimento.','Cabo USB',NULL,'Bancada tecnica - unidade principal','2026-11-20 10:20:00','2026-11-21 10:20:00',NULL,NULL,NULL,549.90,120.00,429.90,0.00,0.00,549.90,'2026-11-19 10:20:00',NULL,NULL);

-- 5. DOIS ITENS POR OS: uma peca e um servico.
INSERT INTO public.itens_os
(id_item_os,id_empresa,id_os,tipo,id_servico,id_peca,descricao,quantidade,valor_unitario,valor_total)
VALUES
(1809,1001,1705,'PECA',NULL,1609,'Display AMOLED Samsung Galaxy A54',1,489.90,489.90),
(1810,1001,1705,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1811,1001,1706,'PECA',NULL,1610,'Bateria compatível Apple iPhone 12',1,219.90,219.90),
(1812,1001,1706,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1813,1001,1707,'PECA',NULL,1611,'Flex do conector de carga Motorola Moto G84',1,139.90,139.90),
(1814,1001,1707,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1815,1001,1708,'PECA',NULL,1612,'Placa sub-board USB-C Xiaomi Redmi Note 12',1,179.90,179.90),
(1816,1001,1708,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1817,1001,1709,'PECA',NULL,1613,'Display LCD Samsung Galaxy A32',1,329.90,329.90),
(1818,1001,1709,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1819,1001,1710,'PECA',NULL,1614,'Bateria Apple iPhone 13',1,269.90,269.90),
(1820,1001,1710,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1821,1001,1711,'PECA',NULL,1615,'Alto-falante auricular Samsung Galaxy S21 FE',1,89.90,89.90),
(1822,1001,1711,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1823,1001,1712,'PECA',NULL,1616,'Camera traseira Motorola Edge 30',1,249.90,249.90),
(1824,1001,1712,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1825,1001,1713,'PECA',NULL,1617,'Conector de carga USB-C Poco X5 Pro',1,79.90,79.90),
(1826,1001,1713,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1827,1001,1714,'PECA',NULL,1618,'Display incell Apple iPhone XR',1,299.90,299.90),
(1828,1001,1714,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1829,1001,1715,'PECA',NULL,1619,'Bateria Samsung Galaxy A23',1,159.90,159.90),
(1830,1001,1715,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1831,1001,1716,'PECA',NULL,1620,'Flex power Motorola Moto G60',1,99.90,99.90),
(1832,1001,1716,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1833,1001,1717,'PECA',NULL,1621,'Camera frontal Xiaomi Redmi Note 11',1,119.90,119.90),
(1834,1001,1717,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1835,1001,1718,'PECA',NULL,1622,'Microfone inferior Apple iPhone 11',1,74.90,74.90),
(1836,1001,1718,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1837,1001,1719,'PECA',NULL,1623,'Display Samsung Galaxy A34',1,379.90,379.90),
(1838,1001,1719,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1839,1001,1720,'PECA',NULL,1624,'Teclado ABNT2 Lenovo IdeaPad 3',1,189.90,189.90),
(1840,1001,1720,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1841,1001,1721,'PECA',NULL,1625,'Bateria interna Dell Inspiron 15 3000',1,299.90,299.90),
(1842,1001,1721,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1843,1001,1722,'PECA',NULL,1626,'Cooler de refrigeracao Acer Aspire 5',1,139.90,139.90),
(1844,1001,1722,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1845,1001,1723,'PECA',NULL,1627,'SSD SATA 480 GB Kingston',1,229.90,229.90),
(1846,1001,1723,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1847,1001,1724,'PECA',NULL,1628,'Fonte 65 W USB-C Dell Latitude',1,289.90,289.90),
(1848,1001,1724,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1849,1001,1725,'PECA',NULL,1629,'Tela 15.6 HD Lenovo V15',1,429.90,429.90),
(1850,1001,1725,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1851,1001,1726,'PECA',NULL,1630,'Conector DC Jack Acer Aspire 3',1,69.90,69.90),
(1852,1001,1726,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1853,1001,1727,'PECA',NULL,1631,'Memoria RAM DDR4 8 GB Crucial',1,169.90,169.90),
(1854,1001,1727,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1855,1001,1728,'PECA',NULL,1632,'Touchpad Asus VivoBook X515',1,159.90,159.90),
(1856,1001,1728,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1857,1001,1729,'PECA',NULL,1633,'Bateria Lenovo ThinkPad T480',1,319.90,319.90),
(1858,1001,1729,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1859,1001,1730,'PECA',NULL,1634,'Display iPad 9a geracao',1,559.90,559.90),
(1860,1001,1730,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1861,1001,1731,'PECA',NULL,1635,'Bateria Samsung Galaxy Tab A8',1,249.90,249.90),
(1862,1001,1731,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1863,1001,1732,'PECA',NULL,1636,'Conector de carga USB-C Motorola Tab G70',1,99.90,99.90),
(1864,1001,1732,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1865,1001,1733,'PECA',NULL,1637,'Camera traseira iPad 8a geracao',1,219.90,219.90),
(1866,1001,1733,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1867,1001,1734,'PECA',NULL,1638,'Alto-falante Samsung Galaxy Tab S6 Lite',1,129.90,129.90),
(1868,1001,1734,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1869,1001,1735,'PECA',NULL,1639,'Bateria Apple Watch Series 6',1,229.90,229.90),
(1870,1001,1735,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1871,1001,1736,'PECA',NULL,1640,'Display AMOLED Samsung Galaxy Watch 4',1,399.90,399.90),
(1872,1001,1736,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1873,1001,1737,'PECA',NULL,1641,'Pulseira e conjunto de encaixe Xiaomi Mi Band 7',1,49.90,49.90),
(1874,1001,1737,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1875,1001,1738,'PECA',NULL,1642,'Botao lateral Apple Watch SE',1,89.90,89.90),
(1876,1001,1738,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1877,1001,1739,'PECA',NULL,1643,'Flex de carga Samsung Galaxy Watch Active 2',1,119.90,119.90),
(1878,1001,1739,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1879,1001,1740,'PECA',NULL,1644,'Joystick analogico controle DualSense PS5',1,89.90,89.90),
(1880,1001,1740,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1881,1001,1741,'PECA',NULL,1645,'HDMI port Xbox Series S',1,139.90,139.90),
(1882,1001,1741,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1883,1001,1742,'PECA',NULL,1646,'Ventoinha interna PlayStation 4 Slim',1,159.90,159.90),
(1884,1001,1742,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1885,1001,1743,'PECA',NULL,1647,'Fonte interna Nintendo Switch',1,199.90,199.90),
(1886,1001,1743,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1887,1001,1744,'PECA',NULL,1648,'Leitor Blu-ray PlayStation 4 Pro',1,279.90,279.90),
(1888,1001,1744,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1889,1001,1745,'PECA',NULL,1649,'Teclado chiclet Acer Aspire 5 A515',1,199.90,199.90),
(1890,1001,1745,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1891,1001,1746,'PECA',NULL,1650,'Webcam integrada Dell Vostro 15',1,149.90,149.90),
(1892,1001,1746,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1893,1001,1747,'PECA',NULL,1651,'Cabo flat de video Lenovo IdeaPad S145',1,89.90,89.90),
(1894,1001,1747,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1895,1001,1748,'PECA',NULL,1652,'Placa auxiliar de carga Samsung Galaxy A52',1,129.90,129.90),
(1896,1001,1748,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1897,1001,1749,'PECA',NULL,1653,'Bateria Motorola Moto G52',1,149.90,149.90),
(1898,1001,1749,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1899,1001,1750,'PECA',NULL,1654,'Conjunto de cameras Xiaomi Redmi Note 10',1,199.90,199.90),
(1900,1001,1750,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1901,1001,1751,'PECA',NULL,1655,'Display Apple iPhone 11 Pro',1,619.90,619.90),
(1902,1001,1751,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00),
(1903,1001,1752,'PECA',NULL,1656,'Conector de audio P2 Dell Inspiron 14',1,79.90,79.90),
(1904,1001,1752,'SERVICO',1607,NULL,'Servico de substituicao de componente',1,90.00,90.00),
(1905,1001,1753,'PECA',NULL,1657,'Carregador 45 W USB-C Lenovo',1,219.90,219.90),
(1906,1001,1753,'SERVICO',1605,NULL,'Diagnostico tecnico',1,60.00,60.00),
(1907,1001,1754,'PECA',NULL,1658,'SSD NVMe 1 TB WD Blue',1,429.90,429.90),
(1908,1001,1754,'SERVICO',1606,NULL,'Mao de obra de reparo eletronico',1,120.00,120.00);

-- 6. ORCAMENTOS para as OS em orcamento e aprovadas.
INSERT INTO public.orcamentos
(id_orcamento,id_empresa,id_os,versao,status,motivo_recusa,emitido_em,decidido_em)
VALUES
(1,1001,1749,1,'PENDING',NULL,'2026-11-14 13:10:00',NULL),
(2,1001,1750,1,'PENDING',NULL,'2026-11-15 14:20:00',NULL),
(3,1001,1751,1,'PENDING',NULL,'2026-11-16 15:30:00',NULL),
(4,1001,1752,1,'APPROVED',NULL,'2026-11-17 16:40:00','2026-11-18 16:40:00'),
(5,1001,1753,1,'APPROVED',NULL,'2026-11-18 09:10:00','2026-11-19 09:10:00'),
(6,1001,1754,1,'APPROVED',NULL,'2026-11-19 10:20:00','2026-11-20 10:20:00');

-- 7. RESERVAS ATIVAS para pecas destinadas as OS em atendimento.
INSERT INTO public.reservas_estoque
(id_reserva,id_empresa,id_item_os,id_peca,quantidade,status)
VALUES
(2,1001,1839,1624,1,'ATIVA'),
(3,1001,1841,1625,1,'ATIVA'),
(4,1001,1843,1626,1,'ATIVA'),
(5,1001,1845,1627,1,'ATIVA'),
(6,1001,1847,1628,1,'ATIVA'),
(7,1001,1849,1629,1,'ATIVA'),
(8,1001,1851,1630,1,'ATIVA'),
(9,1001,1853,1631,1,'ATIVA'),
(10,1001,1855,1632,1,'ATIVA'),
(11,1001,1857,1633,1,'ATIVA'),
(12,1001,1859,1634,1,'ATIVA'),
(13,1001,1861,1635,1,'ATIVA'),
(14,1001,1863,1636,1,'ATIVA'),
(15,1001,1865,1637,1,'ATIVA'),
(16,1001,1867,1638,1,'ATIVA');

-- 8. MOVIMENTACOES: entradas iniciais, consumos e reservas.
INSERT INTO public.movimentacoes_estoque
(id_movimentacao,id_empresa,id_peca,id_os,id_usuario,tipo,quantidade_anterior,delta,quantidade_posterior,motivo)
VALUES
(2201,1001,1609,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Display AMOLED Samsung Galaxy A54.'),
(2202,1001,1610,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Bateria compatível Apple iPhone 12.'),
(2203,1001,1611,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Flex do conector de carga Motorola Moto G84.'),
(2204,1001,1612,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Placa sub-board USB-C Xiaomi Redmi Note 12.'),
(2205,1001,1613,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Display LCD Samsung Galaxy A32.'),
(2206,1001,1614,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Bateria Apple iPhone 13.'),
(2207,1001,1615,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Alto-falante auricular Samsung Galaxy S21 FE.'),
(2208,1001,1616,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Camera traseira Motorola Edge 30.'),
(2209,1001,1617,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Conector de carga USB-C Poco X5 Pro.'),
(2210,1001,1618,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Display incell Apple iPhone XR.'),
(2211,1001,1619,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Bateria Samsung Galaxy A23.'),
(2212,1001,1620,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Flex power Motorola Moto G60.'),
(2213,1001,1621,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Camera frontal Xiaomi Redmi Note 11.'),
(2214,1001,1622,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Microfone inferior Apple iPhone 11.'),
(2215,1001,1623,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Display Samsung Galaxy A34.'),
(2216,1001,1624,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Teclado ABNT2 Lenovo IdeaPad 3.'),
(2217,1001,1625,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Bateria interna Dell Inspiron 15 3000.'),
(2218,1001,1626,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Cooler de refrigeracao Acer Aspire 5.'),
(2219,1001,1627,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para SSD SATA 480 GB Kingston.'),
(2220,1001,1628,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Fonte 65 W USB-C Dell Latitude.'),
(2221,1001,1629,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Tela 15.6 HD Lenovo V15.'),
(2222,1001,1630,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Conector DC Jack Acer Aspire 3.'),
(2223,1001,1631,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Memoria RAM DDR4 8 GB Crucial.'),
(2224,1001,1632,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Touchpad Asus VivoBook X515.'),
(2225,1001,1633,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Bateria Lenovo ThinkPad T480.'),
(2226,1001,1634,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Display iPad 9a geracao.'),
(2227,1001,1635,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Bateria Samsung Galaxy Tab A8.'),
(2228,1001,1636,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Conector de carga USB-C Motorola Tab G70.'),
(2229,1001,1637,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Camera traseira iPad 8a geracao.'),
(2230,1001,1638,NULL,1101,'ENTRADA',0,5,5,'Entrada inicial de estoque para Alto-falante Samsung Galaxy Tab S6 Lite.'),
(2231,1001,1649,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Teclado chiclet Acer Aspire 5 A515.'),
(2232,1001,1650,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Webcam integrada Dell Vostro 15.'),
(2233,1001,1651,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Cabo flat de video Lenovo IdeaPad S145.'),
(2234,1001,1652,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Placa auxiliar de carga Samsung Galaxy A52.'),
(2235,1001,1653,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Bateria Motorola Moto G52.'),
(2236,1001,1654,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Conjunto de cameras Xiaomi Redmi Note 10.'),
(2237,1001,1655,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Display Apple iPhone 11 Pro.'),
(2238,1001,1656,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Conector de audio P2 Dell Inspiron 14.'),
(2239,1001,1657,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para Carregador 45 W USB-C Lenovo.'),
(2240,1001,1658,NULL,1101,'ENTRADA',0,4,4,'Entrada inicial de estoque para SSD NVMe 1 TB WD Blue.'),
(2241,1001,1609,1705,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026005.'),
(2242,1001,1610,1706,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026006.'),
(2243,1001,1611,1707,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026007.'),
(2244,1001,1612,1708,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026008.'),
(2245,1001,1613,1709,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026009.'),
(2246,1001,1614,1710,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026010.'),
(2247,1001,1615,1711,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026011.'),
(2248,1001,1616,1712,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026012.'),
(2249,1001,1617,1713,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026013.'),
(2250,1001,1618,1714,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026014.'),
(2251,1001,1619,1715,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026015.'),
(2252,1001,1620,1716,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026016.'),
(2253,1001,1621,1717,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026017.'),
(2254,1001,1622,1718,1104,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026018.'),
(2255,1001,1623,1719,1103,'CONSUMO',5,-1,4,'Consumo de uma unidade na conclusao da OS 2026019.'),
(2256,1001,1624,1720,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026020.'),
(2257,1001,1625,1721,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026021.'),
(2258,1001,1626,1722,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026022.'),
(2259,1001,1627,1723,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026023.'),
(2260,1001,1628,1724,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026024.'),
(2261,1001,1629,1725,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026025.'),
(2262,1001,1630,1726,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026026.'),
(2263,1001,1631,1727,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026027.'),
(2264,1001,1632,1728,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026028.'),
(2265,1001,1633,1729,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026029.'),
(2266,1001,1634,1730,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026030.'),
(2267,1001,1635,1731,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026031.'),
(2268,1001,1636,1732,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026032.'),
(2269,1001,1637,1733,1103,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026033.'),
(2270,1001,1638,1734,1104,'RESERVA',5,0,5,'Reserva de uma unidade para a OS 2026034.');

-- 9. ALERTAS DE ESTOQUE E MINUTAS DE COMPRA para as 10 pecas sem saldo.
INSERT INTO public.alertas_estoque
(id_alerta,id_empresa,id_peca,id_os,episodio,saldo_disponivel_no_alerta,estoque_minimo,status,criado_em,resolvido_em)
VALUES
(2,1001,1639,1735,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(3,1001,1640,1736,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(4,1001,1641,1737,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(5,1001,1642,1738,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(6,1001,1643,1739,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(7,1001,1644,1740,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(8,1001,1645,1741,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(9,1001,1646,1742,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(10,1001,1647,1743,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL),
(11,1001,1648,1744,1,0,2,'OPEN',CURRENT_TIMESTAMP,NULL);

INSERT INTO public.minutas_compra
(id_minuta,id_empresa,id_alerta,status,criada_em)
VALUES
(2,1001,2,'DRAFT',CURRENT_TIMESTAMP),
(3,1001,3,'DRAFT',CURRENT_TIMESTAMP),
(4,1001,4,'DRAFT',CURRENT_TIMESTAMP),
(5,1001,5,'DRAFT',CURRENT_TIMESTAMP),
(6,1001,6,'DRAFT',CURRENT_TIMESTAMP),
(7,1001,7,'DRAFT',CURRENT_TIMESTAMP),
(8,1001,8,'DRAFT',CURRENT_TIMESTAMP),
(9,1001,9,'DRAFT',CURRENT_TIMESTAMP),
(10,1001,10,'DRAFT',CURRENT_TIMESTAMP),
(11,1001,11,'DRAFT',CURRENT_TIMESTAMP);

INSERT INTO public.itens_minuta_compra
(id_minuta,id_empresa,id_peca,quantidade_sugerida)
VALUES
(2,1001,1639,3),
(3,1001,1640,3),
(4,1001,1641,3),
(5,1001,1642,3),
(6,1001,1643,3),
(7,1001,1644,3),
(8,1001,1645,3),
(9,1001,1646,3),
(10,1001,1647,3),
(11,1001,1648,3);

-- 10. HISTORICO INICIAL DE STATUS DAS CINQUENTA OS.
INSERT INTO public.os_historico_status
(id_empresa,id_os,status_anterior,status_novo,id_usuario_mudou)
VALUES
(1001,1705,'Em Atendimento','Concluída',1101),
(1001,1706,'Em Atendimento','Concluída',1101),
(1001,1707,'Em Atendimento','Concluída',1101),
(1001,1708,'Em Atendimento','Concluída',1101),
(1001,1709,'Em Atendimento','Concluída',1101),
(1001,1710,'Em Atendimento','Concluída',1101),
(1001,1711,'Em Atendimento','Concluída',1101),
(1001,1712,'Em Atendimento','Concluída',1101),
(1001,1713,'Em Atendimento','Concluída',1101),
(1001,1714,'Em Atendimento','Concluída',1101),
(1001,1715,'Em Atendimento','Concluída',1101),
(1001,1716,'Em Atendimento','Concluída',1101),
(1001,1717,'Em Atendimento','Concluída',1101),
(1001,1718,'Em Atendimento','Concluída',1101),
(1001,1719,'Em Atendimento','Concluída',1101),
(1001,1720,'Aprovada','Em Atendimento',1101),
(1001,1721,'Aprovada','Em Atendimento',1101),
(1001,1722,'Aprovada','Em Atendimento',1101),
(1001,1723,'Aprovada','Em Atendimento',1101),
(1001,1724,'Aprovada','Em Atendimento',1101),
(1001,1725,'Aprovada','Em Atendimento',1101),
(1001,1726,'Aprovada','Em Atendimento',1101),
(1001,1727,'Aprovada','Em Atendimento',1101),
(1001,1728,'Aprovada','Em Atendimento',1101),
(1001,1729,'Aprovada','Em Atendimento',1101),
(1001,1730,'Aprovada','Em Atendimento',1101),
(1001,1731,'Aprovada','Em Atendimento',1101),
(1001,1732,'Aprovada','Em Atendimento',1101),
(1001,1733,'Aprovada','Em Atendimento',1101),
(1001,1734,'Aprovada','Em Atendimento',1101),
(1001,1735,'Em Atendimento','Aguardando Peças',1101),
(1001,1736,'Em Atendimento','Aguardando Peças',1101),
(1001,1737,'Em Atendimento','Aguardando Peças',1101),
(1001,1738,'Em Atendimento','Aguardando Peças',1101),
(1001,1739,'Em Atendimento','Aguardando Peças',1101),
(1001,1740,'Em Atendimento','Aguardando Peças',1101),
(1001,1741,'Em Atendimento','Aguardando Peças',1101),
(1001,1742,'Em Atendimento','Aguardando Peças',1101),
(1001,1743,'Em Atendimento','Aguardando Peças',1101),
(1001,1744,'Em Atendimento','Aguardando Peças',1101),
(1001,1745,NULL,'Aberta',1101),
(1001,1746,NULL,'Aberta',1101),
(1001,1747,NULL,'Aberta',1101),
(1001,1748,NULL,'Aberta',1101),
(1001,1749,'Aberta','Em Orçamento',1101),
(1001,1750,'Aberta','Em Orçamento',1101),
(1001,1751,'Aberta','Em Orçamento',1101),
(1001,1752,'Em Orçamento','Aprovada',1101),
(1001,1753,'Em Orçamento','Aprovada',1101),
(1001,1754,'Em Orçamento','Aprovada',1101);

-- Atualiza o proximo numero de OS: as novas ordens ocupam 2026005-2026054.
UPDATE public.empresas
   SET proximo_numero_os = GREATEST(proximo_numero_os, 2026055)
 WHERE id_empresa = 1001;

-- Alinha as sequencias das tabelas que receberam IDs explicitos.
DO $sequences$
DECLARE
    item RECORD;
    max_id BIGINT;
    sequence_name TEXT;
BEGIN
    FOR item IN
        SELECT * FROM (VALUES
            ('clientes','id_cliente'),
            ('fornecedores','id_fornecedor'),
            ('itens_estoque','id_peca'),
            ('ordens_servico','id_os'),
            ('itens_os','id_item_os'),
            ('orcamentos','id_orcamento'),
            ('reservas_estoque','id_reserva'),
            ('movimentacoes_estoque','id_movimentacao'),
            ('alertas_estoque','id_alerta'),
            ('minutas_compra','id_minuta')
        ) AS seq(table_name,column_name)
    LOOP
        EXECUTE format('SELECT MAX(%I) FROM public.%I',item.column_name,item.table_name) INTO max_id;
        sequence_name := pg_get_serial_sequence(format('public.%I',item.table_name),item.column_name);
        IF sequence_name IS NOT NULL AND max_id IS NOT NULL THEN
            PERFORM setval(sequence_name,max_id,TRUE);
        END IF;
    END LOOP;
END;
$sequences$;

COMMIT;

-- 11. CONFERENCIA DOS REGISTROS CRIADOS
SELECT 'clientes' AS tabela, COUNT(*) AS novos_registros FROM public.clientes WHERE id_empresa=1001 AND id_cliente BETWEEN 1305 AND 1354
UNION ALL SELECT 'fornecedores',COUNT(*) FROM public.fornecedores WHERE id_empresa=1001 AND id_fornecedor BETWEEN 1503 AND 1552
UNION ALL SELECT 'itens_estoque',COUNT(*) FROM public.itens_estoque WHERE id_empresa=1001 AND id_peca BETWEEN 1609 AND 1658
UNION ALL SELECT 'ordens_servico',COUNT(*) FROM public.ordens_servico WHERE id_empresa=1001 AND id_os BETWEEN 1705 AND 1754
UNION ALL SELECT 'itens_os',COUNT(*) FROM public.itens_os WHERE id_empresa=1001 AND id_item_os BETWEEN 1809 AND 1908
UNION ALL SELECT 'reservas_estoque',COUNT(*) FROM public.reservas_estoque WHERE id_empresa=1001 AND id_reserva BETWEEN 2 AND 16
UNION ALL SELECT 'movimentacoes_estoque',COUNT(*) FROM public.movimentacoes_estoque WHERE id_empresa=1001 AND id_movimentacao BETWEEN 2201 AND 2270
UNION ALL SELECT 'alertas_estoque',COUNT(*) FROM public.alertas_estoque WHERE id_empresa=1001 AND id_alerta BETWEEN 2 AND 11
UNION ALL SELECT 'minutas_compra',COUNT(*) FROM public.minutas_compra WHERE id_empresa=1001 AND id_minuta BETWEEN 2 AND 11
UNION ALL SELECT 'orcamentos',COUNT(*) FROM public.orcamentos WHERE id_empresa=1001 AND id_orcamento BETWEEN 1 AND 6
UNION ALL SELECT 'os_historico_status',COUNT(*) FROM public.os_historico_status WHERE id_empresa=1001 AND id_os BETWEEN 1705 AND 1754
ORDER BY tabela;
