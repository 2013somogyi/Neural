<!-- Espelho em Markdown da Documentacao_TCC.docx, gerado para leitura e comparação de alterações no git. O documento oficial é o .docx; ao alterar um, atualize o outro no mesmo commit (ver README.md desta pasta). -->

CURSO TÉCNICO EM DESENVOLVIMENTO DE SISTEMAS

LUCAS SOMOGYI DAS VIRGENS
LEANDRO ARAÚJO DE MORAES
RENAN OLIVEIRA MICHELETTI
NICOLAS RICARDO GUABIRABA VICENTE ARAÚJO
KAUAN VIEIRA LEITE

DOCUMENTAÇÃO DO TRABALHO DE CONCLUSÃO DE CURSO

SUMÁRIO

1. PESQUISA

2. FICHAMENTO

3. INTRODUÇÃO E CONTEXTUALIZAÇÃO

4. JUSTIFICATIVA E OBJETIVOS GERAIS

5. METODOLOGIA

6. REQUISITOS NÃO FUNCIONAIS

7. REGRAS DE NEGÓCIO

8. REQUISITOS FUNCIONAIS

9. REFERÊNCIAS BIBLIOGRÁFICAS

10. FERRAMENTAS E TECNOLOGIAS

11. ESTUDO DE CONCORRENTES

12. VALOR GASTO E VALOR GANHO

13. FUNDAMENTAÇÃO APLICADA

14. ESTADO ATUAL DO SISTEMA E EVOLUÇÃO

# 1 PESQUISA

Três pesquisas realizadas com professores da área técnica para avaliação das propostas de temas do nosso Trabalho de Conclusão de Curso. As quatro ideias apresentadas para avaliação foram:

Sistema de Gerenciamento de Restaurante.

Sistema de Gerenciamento de Barbearia.

Sistema de Gerenciamento de Ordens de Serviço.

RPG de turnos (Pokémon Champions).

Após a análise das respostas, das notas e dos comentários apresentados pelos professores, o tema escolhido pelo grupo foi: Sistema de Gerenciamento para Assistência Técnica com Controle de Ordens de Serviço, Garantia e Gestão de Estoque, que receberá o nome comercial de Sistema "Neural".

## 1.1 Definição do tema

O projeto consiste no desenvolvimento do sistema, uma aplicação web que permitirá aos estabelecimentos de assistência técnica cadastrar clientes, equipamentos, gerenciar o estoque de peças e acompanhar o fluxo das Ordens de Serviço (OS). O sistema também buscará permitir que o responsável pelo estabelecimento cadastre técnicos e acompanhe as garantias dos serviços executados. Inicialmente, o projeto terá como público-alvo prestadores de serviço de pequeno porte e assistências de bairro, que frequentemente ainda organizam seus atendimentos por meio de agendas de papel, planilhas simples ou mensagens.

## 1.2 Resultados das três pesquisas

De maneira geral, os professores avaliaram positivamente o tema escolhido, considerando-o pertinente ao curso, relevante para os pequenos negócios e viável para ser desenvolvido dentro do período disponível para o TCC. Como exemplo, as avaliações apresentaram os seguintes resultados:

Pertinência: média 8,3.

Relevância: média 7,6.

Viabilidade: média 9,3.

Os comentários também destacaram que o projeto apresenta grande potencial de aplicação prática, busca solucionar dificuldades estruturais na organização de pequenas oficinas e possui a possibilidade de ser desenvolvido aplicando as tecnologias estudadas durante o curso.

## 1.3 Pertinência do tema

O tema é pertinente porque está diretamente relacionado ao curso Técnico em Desenvolvimento de Sistemas. Para sua construção, será necessário aplicar conhecimentos práticos da formação, como: levantamento e análise de requisitos para entender o fluxo de uma oficina, modelagem de banco de dados relacional para conectar clientes, aparelhos e peças, programação backend para as regras de negócio das Ordens de Serviço, além da criação de interfaces web responsivas. O sistema contará com funcionalidades operacionais de C.R.U.D. (Create, Read, Update, Delete) e autenticação de usuários, permitindo que o grupo demonstre as competências técnicas e arquiteturais desenvolvidas ao longo do curso.

## 1.4 Relevância do tema

O tema é relevante porque pretende propor uma solução para dificuldades comuns enfrentadas por pequenas assistências técnicas: a organização e o acompanhamento do fluxo das ordens de serviço. Quando as OS são controladas apenas por telefone, WhatsApp ou blocos de papel, podem ocorrer problemas como perda de informações do aparelho, falhas de comunicação sobre o status do serviço e dificuldades para controlar as requisições de peças no estoque. Com a utilização de uma plataforma centralizada, a empresa poderá ter uma visão organizada das ordens abertas, em andamento e concluídas. O sistema busca contribuir para a melhoria no atendimento, a redução de retrabalho e o auxílio na profissionalização da gestão do estabelecimento.

## 1.5 Análise da macrorregião

Em uma perspectiva de macrorregião, considerando o cenário brasileiro, observa-se que pequenos negócios têm buscado ferramentas digitais para organizar seus serviços. O uso de sistemas web acompanha a transformação digital presente em diferentes setores da economia. O setor de manutenção e reparos possui grande variedade de serviços e estabelecimentos. Soluções de gerenciamento de OS podem ser adotadas por assistências de informática, consertos de celulares e profissionais autônomos. O projeto está, portanto, inserido na tendência de automatização de processos operacionais voltados às pequenas empresas.

## 1.6 Análise da microrregião

Na microrregião de Embu das Artes, Taboão da Serra, Itapecerica da Serra e municípios próximos, existem diversas assistências que atendem a população local. A pesquisa de campo que será realizada pelo grupo buscará levantar como esses estabelecimentos realizam o controle dos atendimentos atualmente e quais são as principais dificuldades enfrentadas no uso de métodos manuais ou aplicativos não especializados. O levantamento de dados junto à comunidade (através de entrevistas e questionários) ajudará a confirmar a hipótese de que há demanda por uma solução acessível e a validar as funcionalidades propostas pelo nosso sistema.

## 1.7 Ciclo de vida do setor

O setor de manutenção e serviços pode ser considerado um setor maduro, pois possui grande quantidade de estabelecimentos operando. Entretanto, a utilização de sistemas de gestão unificados por micro e pequenas assistências ainda parece estar em processo de adoção, o que será investigado ao longo da pesquisa. A proposta do TCC se insere na necessidade desses negócios de modernizarem seus controles (passando do papel para o ambiente web) para se manterem competitivos, organizados e transparentes perante os consumidores.

## 1.8 Avanços tecnológicos e tendências

O projeto está alinhado com tendências da área de Desenvolvimento de Sistemas, como:

Aplicações web acessíveis localmente ou via nuvem.

Sistemas focados em nichos específicos (SaaS para pequenas empresas).

Bancos de dados relacionais para rastreabilidade de histórico.

Interfaces focadas em usabilidade (UX) para agilizar o atendimento de balcão.

## 1.9 Viabilidade do projeto (Escopo)

O tema foi considerado viável porque possui um escopo que pode ser delimitado para caber no cronograma do TCC. Para garantir a execução, o projeto será dividido.

Fará parte da primeira versão:

Cadastro de clientes, técnicos e peças (estoque), com registro do equipamento atendido em cada Ordem de Serviço.

Emissão e acompanhamento de Ordens de Serviço (OS).

Gestão de status de andamento das OS.

Consulta de histórico de aparelhos.

Emissão de relatórios operacionais em PDF e Excel (plano Avançado).

Planos de assinatura (Básico e Avançado) com verificação de acesso por plano.

Garantia automática nos planos Básico e Avançado: ao abrir uma OS, o sistema identifica retorno em garantia do mesmo cliente e equipamento dentro do prazo registrado, vincula a OS à de origem e zera a mão de obra (peças cobradas normalmente).

Peças vinculadas à OS com reserva e baixa automática de estoque (plano Avançado, módulo de estoque): reserva ao entrar em "Em Atendimento" e baixa definitiva na conclusão.

A integração complexa com sistemas fiscais (SEFAZ ou prefeituras) para emissão de Nota Fiscal, a automação de envio de mensagens via WhatsApp, módulos completos de controle e gestão financeira profunda do estabelecimento, agenda de atendimentos, minuta automática de pedido de compra, trilha de auditoria completa e integração com gateway de pagamento não integram a versão inicial e são propostas para expansões futuras. O desenvolvimento utiliza tecnologias como Node.js, React e o banco de dados relacional PostgreSQL (Supabase), ferramentas adequadas à proposta web e familiares ao grupo.

## 1.10 Meio ambiente e sustentabilidade

O sistema poderá contribuir com a redução do uso de blocos de OS em papel, já que as informações ficarão centralizadas no banco de dados. Durante o desenvolvimento, o grupo pretende adotar boas práticas, como preferência por arquivos e versionamento digitais em nuvem, programação de interfaces leves para reduzir uso de processamento desnecessário, e aplicação de conceitos de acessibilidade para tornar a interface legível e ergonomicamente favorável ao uso contínuo.

## 1.11 Justificativa da escolha diante dos demais temas

A escolha do Sistema de Gerenciamento para Assistência Técnica se deu pelo maior equilíbrio entre as possibilidades de aplicação técnica, relevância e viabilidade. O projeto possui um escopo claro e permite o contato direto com um público-alvo acessível na microrregião (oficinas e assistências de celulares/informática), o que facilitará a validação dos requisitos.

## 1.12 Conclusão

Com base na avaliação dos professores e na análise preliminar de cenário, concluímos que o desenvolvimento do sistema é uma proposta pertinente e viável. Ele exige a aplicação direta das disciplinas estudadas no curso e propõe uma ferramenta útil para as rotinas operacionais de assistências técnicas, possuindo controle delimitado de escopo para a entrega acadêmica.

## 1.13 Pesquisa de campo - análise dos resultados

Com o objetivo de validar os requisitos funcionais e compreender as rotinas reais de pequenos negócios de manutenção e reparos na microrregião (Embu das Artes, Taboão da Serra e entorno), foi aplicado um questionário estruturado composto por 10 questões fechadas. A amostra contou com a participação de 5 gestores e proprietários de estabelecimentos locais. A seguir, apresentam-se os gráficos percentuais e a análise detalhada de cada questão.

### 1.13.1 Pergunta 1

Qual é o principal segmento de atuação do seu estabelecimento?

![Gráfico da pesquisa de campo](imagens/imagem-1.png)

Na primeira pergunta, os participantes foram questionados sobre o principal segmento de atuação de seus estabelecimentos. A totalidade da amostra, representada por 100% dos entrevistados (5 respondentes), atua em serviços gerais de manutenção e reparos. Esse resultado demonstra que a demanda por organização operacional abrange diversas frentes de assistência técnica local, validando a flexibilidade de aplicação do sistema Neural para diferentes perfis de oficinas e prestadores de serviços da microrregião.

### 1.13.2 Pergunta 2

Como você realiza o controle das Ordens de Serviço (O.S.) e orçamentos atualmente?

![Gráfico da pesquisa de campo](imagens/imagem-2.png)

Na segunda pergunta, buscou-se identificar como é feito o controle atual das Ordens de Serviço e orçamentos. Os dados revelam que 40% utilizam planilhas (Excel) ou documentos de texto, outros 40% dependem exclusivamente de mensagens via WhatsApp sem registro formal, e apenas 20% já utilizam algum sistema digital específico. Constata-se que 80% dos estabelecimentos ainda operam com ferramentas genéricas ou informais, o que evidencia uma lacuna clara de centralização de dados e justifica diretamente a proposta do sistema Neural.

### 1.13.3 Pergunta 3

Qual é a sua maior dificuldade hoje na gestão diária dos serviços?

![Gráfico da pesquisa de campo](imagens/imagem-3.png)

Na terceira pergunta, os gestores apontaram qual é o maior gargalo enfrentado na rotina diária. A dificuldade mais recorrente foi o controle de status e prazos de entrega (40%), seguida de forma igualitária pela perda de informações/histórico de clientes (20%), falta de controle de peças no estoque (20%) e desorganização nas cobranças (20%). Esses números comprovam que as dores reais do setor coincidem exatamente com os módulos principais projetados para o sistema Neural (fluxo de status, histórico rastreável e baixa de estoque).

### 1.13.4 Pergunta 4

É comum o cliente solicitar orçamento prévio que precisa ser convertido em O.S.?

![Gráfico da pesquisa de campo](imagens/imagem-4.png)

Na quarta pergunta, avaliou-se a frequência com que orçamentos prévios precisam ser convertidos em Ordens de Serviço após a aprovação do cliente. Unanimemente, 100% dos entrevistados responderam que esse fluxo faz parte de sua rotina comercial. Esse resultado valida a necessidade de o sistema possuir um módulo ágil de geração e aprovação de orçamentos com conversão direta em O.S., evitando retrabalho de digitação no atendimento de balcão.

### 1.13.5 Pergunta 5

Já enfrentou falhas de comunicação com o cliente sobre o andamento do serviço?

![Gráfico da pesquisa de campo](imagens/imagem-5.png)

Na quinta pergunta, investigou-se a ocorrência de ruídos na comunicação com o cliente (como cobranças antecipadas ou esquecimento na retirada de equipamentos). A grande maioria, representada por 80% dos respondentes, afirmou já ter enfrentado esse problema, enquanto apenas 20% relataram não ter dificuldades nesse aspecto. Isso reforça a importância de o sistema organizar visualmente os status de andamento ('Em Atendimento', 'Aguardando Peça', 'Concluído') para manter a transparência e agilizar o retorno ao consumidor.

### 1.13.6 Pergunta 6

Sente necessidade de acompanhar qual técnico executou cada serviço?

![Gráfico da pesquisa de campo](imagens/imagem-6.png)

Na sexta pergunta, os participantes foram questionados sobre a necessidade de vincular o técnico responsável à execução de cada serviço para fins de produtividade ou comissionamento. A maioria, correspondente a 60%, afirmou sentir essa necessidade, enquanto 40% indicaram que o controle atual é suficiente ou atuam de forma individual. Os dados justificam a inclusão do cadastro de técnicos e do histórico registrado nas Ordens de Serviço, atendendo tanto oficinas com equipes quanto profissionais autônomos em expansão.

### 1.13.7 Pergunta 7

Como é feito o controle de pagamentos e contas a receber das O.S. finalizadas?

![Gráfico da pesquisa de campo](imagens/imagem-7.png)

Na sétima pergunta, analisou-se como ocorre o controle financeiro dos serviços concluídos. Verificou-se que 60% realizam anotações manuais ou na própria via física da O.S., e 40% recorrem a planilhas avulsas no computador, sem nenhum registro de uso de sistema integrado. A fragilidade desses métodos confirma a relevância de centralizar os valores e descontos diretamente no fechamento da Ordem de Serviço dentro da plataforma.

### 1.13.8 Pergunta 8

Considera importante ter catálogo de serviços e estoque básico para preencher a O.S.?

![Gráfico da pesquisa de campo](imagens/imagem-8.png)

Na oitava pergunta, buscou-se medir o valor percebido de um catálogo padronizado de serviços e peças vinculado ao preenchimento da O.S. A totalidade dos participantes, somando 100% das respostas, afirmou que essa funcionalidade ajudaria significativamente a economizar tempo. Esse dado corrobora a arquitetura relacional do banco de dados do Neural, que interliga peças, serviços e ordens para automatizar cálculos e dar baixa no estoque.

### 1.13.9 Pergunta 9

Qual dispositivo seria mais utilizado no dia a dia para acessar o sistema?

![Gráfico da pesquisa de campo](imagens/imagem-9.png)

Na nona pergunta, identificou-se a preferência de hardware para o uso cotidiano da ferramenta. Observou-se que 80% utilizariam ambos os dispositivos (computador na recepção e celular na bancada), enquanto 20% utilizariam apenas computador ou notebook. Esse resultado fundamenta a decisão técnica de desenvolver uma aplicação web responsiva (Single Page Application em React e Node.js), garantindo fluidez tanto em telas maiores quanto em dispositivos móveis.

### 1.13.10 Pergunta 10

Estaria disposto a substituir seu método atual por um sistema digital integrado?

![Gráfico da pesquisa de campo](imagens/imagem-10.png)

Na décima e última pergunta, avaliou-se a intenção real de adoção de uma plataforma digital que reúna geração de O.S. em PDF, controle de status, histórico e gestão simplificada. Houve unanimidade de 100% de aceitação entre os entrevistados, que declararam estar dispostos a migrar seus controles atuais. Essa resposta valida a hipótese central do TCC e comprova a viabilidade comercial e aderência de mercado do sistema Neural na microrregião pesquisada.

### 1.13.11 Conclusão geral da pesquisa de campo

A análise individualizada das 10 questões aplicadas em campo comprova que os pequenos estabelecimentos de manutenção e reparos da região operam majoritariamente sem sistemas integrados (80%), sofrendo com falhas de comunicação (80%), controles financeiros manuais ou em planilhas avulsas (100%) e dificuldades no acompanhamento de prazos, peças e históricos. Com 100% de aceitação para a adoção de um sistema digital integrado e 80% de demanda por acesso híbrido (computador e celular), o projeto Neural mostra-se tecnicamente adequado e comercialmente viável para solucionar as dores mapeadas.

QUESTIONÁRIO APLICADO NA PESQUISA DE CAMPO

Instrumento de Coleta de Dados: Organização de Serviços e Atendimentos - Pequenos Negócios

1. Qual é o principal segmento de atuação do seu estabelecimento?

(   ) Assistência Técnica de Celulares e Eletrônicos

(   ) Oficina Mecânica ou de Motos

(   ) Suporte em TI / Informática

(   ) Outro tipo de manutenção e reparo

2. Como você realiza o controle das Ordens de Serviço (O.S.) e orçamentos atualmente?

(   ) Totalmente no papel (blocos impressos, cadernos)

(   ) Planilhas (Excel) ou documentos de texto (Word)

(   ) Apenas por mensagens (WhatsApp) sem registro formal

(   ) Já utilizo um sistema digital específico

3. Qual é a sua maior dificuldade hoje na gestão diária dos serviços?

(   ) Perda de informações ou falta de histórico dos clientes

(   ) Dificuldade em controlar o status da O.S. e o prazo de entrega

(   ) Falta de controle de peças utilizadas (estoque)

(   ) Desorganização nas cobranças e contas a receber

4. No seu fluxo de trabalho, é comum o cliente solicitar um orçamento prévio que, apenas após a aprovação, precisa ser convertido em uma O.S. de execução?

(   ) Sim

(   ) Não

5. Você já enfrentou problemas de falha de comunicação com o cliente sobre o andamento do serviço (ex: cliente cobrando antes da hora ou esquecendo de buscar o equipamento)?

(   ) Sim

(   ) Não

6. Em relação à equipe, você sente necessidade de registrar e acompanhar qual técnico executou qual serviço (para fins de produtividade ou cálculo de comissão)?

(   ) Sim

(   ) Não, o controle atual já é suficiente ou trabalho sozinho(a)

7. Como é feito o controle de pagamentos e contas a receber das O.S. finalizadas hoje?

(   ) Anotação manual ou na própria via de papel da O.S.

(   ) Planilha avulsa no computador

(   ) Sistema financeiro integrado

(   ) Não faço um controle rigoroso do que fica pendente (fiado/parcelado)

8. Você considera importante que o sistema tenha um catálogo de serviços padronizado e um estoque básico para preencher a O.S. mais rapidamente?

(   ) Sim, ajudaria muito a economizar tempo

(   ) Não, prefiro digitar tudo manualmente a cada novo serviço

9. Qual dispositivo seria mais utilizado por você e sua equipe para acessar o sistema no dia a dia?

(   ) Apenas Computador / Notebook

(   ) Apenas Celular / Smartphone

(   ) Ambos (Computador na recepção e Celular na bancada/oficina)

10. Se você tivesse acesso a um sistema digital que reunisse a geração de O.S. em PDF, controle de status, histórico de clientes e gestão financeira simples, você estaria disposto a substituir seu método atual?

(   ) Sim

(   ) Não

# 2 FICHAMENTO

FICHAMENTO - 5 PESQUISAS PARA FUNDAMENTAÇÃO DO TCC

Curso: Técnico em Desenvolvimento de Sistemas

Componente: Planejamento do Trabalho de Conclusão de Curso

Tema do TCC: Sistema de Gerenciamento para Assistência Técnica com Controle de Ordens de Serviço, Garantia e Gestão de Estoque

Nome do Sistema: Neural

Objetivo: reunir pesquisas que fundamentem a proposta de desenvolver um sistema informatizado para assistência técnica, avaliando as necessidades operacionais e de organização desses pequenos negócios.

## 2.1 Fichamento 1 - Brasil Mais Produtivo

Autor/Instituição: Ministério do Desenvolvimento, Indústria, Comércio e Serviços (MDIC)

Título: Brasil Mais Produtivo

Ano: 2026

Link: https://brasilmaisprodutivo.mdic.gov.br/

Resumo: O programa federal de apoio a micro e pequenas empresas na busca por transformação digital. A constatação de que a adoção de tecnologias é essencial para o aumento da eficiência, produtividade e competitividade dos pequenos negócios. Sustenta a premissa de que sistemas gerenciais estão alinhados a um movimento maior de modernização das pequenas empresas brasileiras.

## 2.2 Fichamento 2 - Como organizar uma assistência técnica

Autor/Instituição: MAP-OS

Título: Como organizar uma assistência técnica: guia prático

Ano: 2026

Link: https://ordemdeservico.com.br/blog/como-organizar-assistencia-tecnica/

Resumo: Um guia sobre as rotinas necessárias em uma assistência técnica, destacando a exigência de registrar peças e histórico. A indicação de que todo atendimento exige registro formal de defeito, diagnóstico e peças utilizadas. Valida a modelagem do banco de dados do projeto, justificando a inclusão dos módulos de controle de estoque de peças e do histórico rastreável atrelado à Ordem de Serviço.

## 2.3 Fichamento 3 - Escolhendo um sistema de OS

Autor/Instituição: Carolina Durval / GestãoClick

Título: Como escolher um sistema de ordem de serviço para assistência técnica?

Ano: 2026

Link: https://gestaoclick.com.br/blog/ordem-de-servico-para-assistencia-tecnica/

Resumo: Um artigo apontando os riscos operacionais enfrentados quando o controle de OS e de equipamentos é falho ou manual. A afirmação de que a falta de registros claros gera atrasos operacionais e conflitos com os clientes. Fundamenta o objetivo principal do projeto: substituir os blocos de papel por uma interface web unificada de Ordens de Serviço.

## 2.4 Fichamento 4 - Gestão de insumos e peças no pequeno negócio

Autor/Instituição: Sebrae

Título: Como fazer a gestão do pequeno negócio

Ano: 2025

Link: https://meuatendimento.sebrae.com.br/

Resumo: Materiais sobre a importância do planejamento e controle das atividades e dos custos operacionais no pequeno negócio. A necessidade de acompanhar o custo de operação, o que no caso das assistências envolve diretamente a compra e a utilização de peças. Justifica a integração do módulo de Gestão de Estoque às Ordens de Serviço, permitindo que a assistência tenha visão clara das peças aplicadas nos reparos.

## 2.5 Fichamento 5 - Fluxo e organização gerencial

Autor/Instituição: Sebrae

Título: Fluxo de processos para MEI: aprenda a organizar as rotinas

Ano: 2026

Link: https://meuatendimento.sebrae.com.br/

Resumo: Orientações para pequenos empreendedores sobre como estruturar rotinas e controlar as saídas (custos). A importância de centralizar dados para identificar rapidamente falhas de processo ou gargalos de atendimento. Ajuda a embasar a criação de status de acompanhamento ("Aguardando Peça", "Em Análise", "Concluído") dentro do painel do sistema, melhorando o fluxo gerencial.

# 3 INTRODUÇÃO E CONTEXTUALIZAÇÃO

## 3.1 Cenário da Área Profissional

A área de Desenvolvimento de Sistemas possui forte atuação na criação de ferramentas que auxiliam as organizações na gestão de suas informações e processos operacionais. Ao mapear rotinas e projetar bancos de dados e interfaces, os desenvolvedores entregam soluções que substituem o registro informal por processos estruturados e auditáveis.

No setor de prestação de serviços, como o de assistências técnicas (informática, celulares e eletrônicos em geral), o acompanhamento rigoroso do fluxo de trabalho é fundamental. Entretanto, é comum observar que estabelecimentos de pequeno porte utilizam blocos de anotações ou aplicativos genéricos de mensagens para registrar a entrada de equipamentos, orçamentos e aprovações. Esse modelo de controle descentralizado pode favorecer o surgimento de dificuldades operacionais, como atrasos, perdas no histórico de defeitos, falta de controle sobre peças utilizadas e ruídos de comunicação com os clientes.

Diante deste cenário, e visando aplicar os conhecimentos práticos do curso, surge a proposta tecnológica do sistema web, que busca integrar o acompanhamento de Ordens de Serviço (OS), o histórico de garantias e o controle de estoque em uma única plataforma web.

## 3.2 Identificação de Demandas e Tendências do Setor

Para o nicho de assistências técnicas, a pesquisa bibliográfica aponta a necessidade crescente de sistemas que organizem o controle operacional. Entre as tendências tecnológicas e demandas desse setor, destacam-se:

A padronização da abertura e acompanhamento digital de Ordens de Serviço.

O registro unificado com o histórico do equipamento e dados do cliente.

O controle de estoque com movimentações registradas (entrada, saída e ajuste) e alerta de estoque mínimo.

A organização visual dos status de conserto para evitar gargalos produtivos na bancada dos técnicos.

O projeto busca se inserir neste contexto, propondo uma ferramenta que possa modernizar as rotinas de pequenos negócios locais, substituindo o papel por uma interface web responsiva e focada na agilidade do balcão de atendimento.

# 4 JUSTIFICATIVA E OBJETIVOS GERAIS

## 4.1 Justificativa

A necessidade que deu origem ao projeto foi identificada a partir da experiência de um dos integrantes do grupo, que trabalhou em uma assistência técnica e também possui contato com pessoas que atuam nesse ramo. A partir dessas experiências, foram percebidas dificuldades relacionadas à organização e ao controle das Ordens de Serviço e do estoque em pequenos negócios de assistência técnica. O uso improvisado de blocos físicos e planilhas desconexas frequentemente dificulta a busca pelo histórico de um aparelho ou a conferência de garantias.

Isso motivou o grupo a buscar uma solução tecnológica focada nesse contexto.

## 4.2 Problema de Pesquisa

Como um sistema web centralizado pode otimizar o controle de Ordens de Serviço (OS) e facilitar a gestão do estoque de peças em micro, pequenas e médias assistências técnicas?

## 4.3 Hipóteses

Um sistema web centralizado pode reduzir o tempo de busca por informações de clientes e aparelhos, em comparação com processos manuais físicos.

A integração do controle de Ordens de Serviço com o módulo de estoque poderá facilitar a contabilização das peças aplicadas nos reparos.

O registro automatizado do histórico dos equipamentos poderá aumentar a rastreabilidade das informações e facilitar a consulta aos dados dos atendimentos e garantias anteriores.

## 4.4 Objetivo Geral

Desenvolver o sistema web para centralizar o gerenciamento de Ordens de Serviço (OS), rotinas operacionais, garantias e controle de estoque de peças em pequenas e médias assistências técnicas.

## 4.5 Objetivos Específicos

Criar um banco de dados relacional para estruturar e centralizar os dados de clientes, técnicos, peças em estoque e histórico de manutenções.

Desenvolver interfaces web responsivas (utilizando NodeJS e React) para permitir o cadastro e a emissão ágil de Ordens de Serviço.

Implementar um módulo de gestão de estoque com movimentações registradas e histórico, vinculado ao controle operacional das OS.

Desenvolver lógicas de backend para gerenciar os status de andamento das OS e o controle de datas de garantia.

Realizar pesquisas de mercado e de campo para validar requisitos e testar a aceitação da interface e das rotinas propostas no escopo inicial do TCC.

# 5 METODOLOGIA

Para a organização e o acompanhamento das atividades do projeto, utilizaremos o Microsoft Planner, que auxiliará na distribuição das tarefas e no acompanhamento das etapas do desenvolvimento.

A implementação é realizada utilizando React (com Vite) na interface e Node.js no servidor, considerando que o sistema é utilizado, em sua maioria, pela internet. Optou-se por essa stack baseada em JavaScript por diversos motivos, entre eles: a utilização de uma linguagem unificada, que proporciona um código mais integrado e fácil de dar manutenção; a arquitetura baseada em componentes do React, que permite uma separação clara da interface de usuário; o funcionamento como SPA (Single Page Application), garantindo navegação fluida; a facilidade na instalação e atualização de pacotes via NPM; a autenticação via JWT (JSON Web Tokens), com sessão válida por 24 horas, que simplifica a implementação de login e registro de funcionários com segurança.

Além disso, o ecossistema React e Node.js oferece segurança e extensibilidade, permitindo a personalização e expansão do sistema por meio de pacotes, ampla documentação e uma arquitetura de processamento assíncrono de alto desempenho, recomendada para aplicações web de gestão que lidam com múltiplas requisições simultâneas. Na interface, a estilização utiliza Tailwind CSS e os gráficos da Visão geral utilizam a biblioteca Chart.js; as listagens são tabelas próprias em React, com busca, filtros e paginação, e a exportação de dados em Excel é um recurso do plano Avançado.

Para a construção e o armazenamento da informação, são utilizados métodos de modelagem de dados relacional e a linguagem SQL. O banco de dados adotado é o PostgreSQL, hospedado no Supabase, devido à sua estabilidade, integridade referencial, bom desempenho e baixo custo inicial. O esquema do banco é versionado no repositório do projeto (pasta infoTestes), o que garante a integridade dos vínculos obrigatórios entre as tabelas de clientes, peças e ordens de serviço e permite o cruzamento de informações necessário para a geração de históricos.

# 6 REQUISITOS NÃO FUNCIONAIS

Arquitetura

1. O Sistema deve utilizar arquitetura em camadas, com as regras de negócio concentradas no back-end.

2. Disponibilidade 24h.

Interface

3. O Sistema deve ter o modo escuro.

4. O cadastro da empresa deve ter o ViaCEP integrado para preenchimento do endereço.

5. Gerar relatórios em PDF com o logo e os dados da empresa cadastrada.

Segurança e login

6. Autenticação do login.

7. A troca de login e de senha deve exigir código de verificação enviado por e-mail.

Regras de negócio

8. Os descontos devem ser incluídos ao emitir a OS.

9. A reserva das peças vinculadas à OS deve ser feita ao entrar em "Em Atendimento", bloqueando a transição sem saldo disponível, e a baixa definitiva deve ocorrer na conclusão da OS.

10. O Sistema deve organizar a fila de OS com filtros por período e status.

11. Adicionar comentários/histórico na OS.

Estoque

12. Todo item de estoque deve ter registro de fornecedor vinculado.

13. O Sistema deve emitir alerta quando o estoque atingir o nível mínimo cadastrado.

Padronização de IDs

14. Os IDs técnicos são sequenciais e gerados pelo banco de dados, sem prefixo.

15. O número da OS é sequencial e único dentro de cada empresa.

16. Cada empresa acessa somente os seus próprios dados (isolamento por empresa).

17. O histórico de status de cada OS deve ficar registrado.

18. Os comentários registrados na OS devem identificar o autor e a data.

19. As movimentações de estoque devem ficar registradas com histórico.

Unicidade de dados

20. Não pode existir 2 clientes com o mesmo telefone.

21. Não pode existir 2 fornecedores com o mesmo CNPJ.

22. Não pode existir 2 funcionários com o mesmo CPF.

# 7 REGRAS DE NEGÓCIO

Controle de Garantia (planos Básico e Avançado): cada OS registra o prazo de garantia do serviço (configurável pela empresa nas Configurações) e, ao ser concluída, a data de término da garantia. Ao abrir uma nova OS, o sistema procura automaticamente uma OS concluída do mesmo cliente com o mesmo identificador de equipamento (número de série/IMEI/placa, normalizado) dentro do prazo de garantia registrado; encontrando, classifica a nova OS como retorno em garantia, vincula-a à OS de origem, zera automaticamente a mão de obra (as peças continuam cobradas normalmente), notifica o gerente e exibe selo/banner na tela. Sem identificador válido, não há classificação automática. A OS de garantia preserva a data de término original, sem reiniciar o prazo. O gerente pode remover ou marcar a classificação manualmente, com motivo registrado; o técnico não altera essa classificação.

Alerta de Estoque Mínimo: quando o saldo de uma peça atinge o nível mínimo cadastrado, o sistema gera uma notificação interna para a empresa, sinalizando a necessidade de reposição. A geração automática de minuta de Pedido de Compra é proposta de expansão futura.

Movimentação de Estoque e Peças da OS (plano Avançado): na edição da OS, peças do estoque podem ser vinculadas e removidas, com quantidade e preço unitário (padrão: preço de venda, editável), e o total é transparente — mão de obra + peças − desconto = valor líquido — recalculado no servidor; OS antiga sem peças mantém os valores, com a mão de obra igual ao total anterior. As peças ficam reservadas enquanto a OS está "Em Atendimento": entrar nesse status reserva todas atomicamente, sem reserva parcial, e saldo insuficiente bloqueia a transição com erro claro indicando a peça e o disponível; vincular ou aumentar a quantidade durante o atendimento reserva apenas a diferença. O saldo disponível é o físico menos o reservado, e reservar não baixa o físico. Ir para "Aguardando Peças" ou "Cancelada", remover a peça ou excluir a OS libera a reserva; concluir a OS consome a reserva com baixa definitiva do saldo físico e movimentação de saída vinculada à OS, sem dupla baixa. Saída ou ajuste manual de estoque não consome saldo reservado. Entradas, saídas e ajustes manuais também são registrados como movimentações, com histórico consultável.

Histórico da OS: as mudanças de status e os comentários de cada OS ficam registrados com autor e data, permitindo acompanhar a evolução do atendimento. Uma trilha de auditoria completa e imutável de todas as alterações é proposta de expansão futura.

Gerenciamento de Acesso e Assinatura: o acesso aos recursos e funcionalidades do sistema é condicionado à existência de um plano de assinatura ativo e às permissões do plano contratado (Básico ou Avançado), verificadas no servidor. Embora módulos complexos de gestão financeira da assistência técnica não constem na versão inicial, o sistema implementa a estrutura de planos e a verificação de acesso; a integração com gateway de pagamento para cobrança real é etapa posterior de implantação, e enquanto ela não ocorre o fluxo de pagamento é apresentado de forma identificada como simulação. A garantia automática vale nos dois planos; o vínculo de peças, a reserva e a baixa acompanham o módulo de estoque do plano Avançado — no Básico, a seção de peças aparece travada, com caminho de upgrade, e vínculos/reservas existentes antes de um downgrade são honrados até a conclusão ou o cancelamento, sem apagar dados.

Exclusão de OS: a exclusão de uma OS só pode ser realizada por usuário com perfil gerente, e o registro é excluído de forma lógica, preservando o histórico e liberando eventuais reservas de peças.

Ciclo de Vida e Status da OS (Progressão Lógica de Status): uma OS não pode transitar de "Aberta" diretamente para "Concluída". O fluxo de status é Aberta, Em Orçamento, Aprovada, Em Atendimento, Aguardando Peças, Concluída e Cancelada, e o servidor valida as transições permitidas, registrando o histórico de cada mudança.

# 8 REQUISITOS FUNCIONAIS

Autenticação e acesso

1. Realizar Login/Logout.

2. Autenticação do login.

3. Trocar senha e login com validação por código enviado por e-mail.

Cadastros base

4. Manter cliente.

5. Inativar cliente.

6. Cadastrar fornecedor.

7. Cadastrar funcionário.

8. Registrar o equipamento atendido na OS (tipo, modelo e identificador) e consultar seu histórico.

9. Registrar os valores de serviços e mão de obra na OS.

10. Manter os dados da empresa e as configurações do sistema (perfil gerente).

Estoque

11. Manter estoque.

12. Cadastrar categoria de itens de estoque.

13. Verificar estoque.

14. Registrar entrada de itens no estoque.

15. Registrar saída de itens do estoque.

16. Registrar ajuste de estoque a partir de contagem/inventário.

17. Definir e controlar estoque mínimo (alerta de reposição).

18. Consultar histórico de movimentação de estoque, incluindo a baixa de peças vinculada à OS.

Atendimento e orçamento

19. Consultar a fila de OS, prazos e prioridades.

20. Exibir solicitação de OS.

21. Gerar orçamento.

22. Aprovar ou recusar orçamento.

Ordem de Serviço (OS)

23. Registrar OS.

24. Emitir OS.

25. Organizar fila de OS.

26. Modificar status de OS.

27. Adicionar comentários/histórico na OS.

28. Vincular e remover peças na OS, com quantidade e preço unitário, reservar o estoque em "Em Atendimento", liberar a reserva ao sair desse status e baixar definitivamente na conclusão (plano Avançado).

29. Registrar garantia e classificar automaticamente o retorno em garantia na abertura da OS, zerando a mão de obra e vinculando à OS de origem (planos Básico e Avançado).

30. Consultar garantia (selo/banner e OS de origem) e permitir ao gerente remover ou marcar a classificação com motivo registrado.

31. Emitir fechamento de OS.

Gestão e relatórios

32. Exibir OS.

33. Emitir relatórios avançados de serviços em PDF e Excel (plano Avançado).

34. Exibir a Visão geral gerencial (plano Avançado).

# 9 REFERÊNCIAS BIBLIOGRÁFICAS

BRASIL. Ministério do Desenvolvimento, Indústria, Comércio e Serviços (MDIC). Brasil Mais Produtivo. Disponível em: https://brasilmaisprodutivo.mdic.gov.br/

Acesso em: 17 ago. 2026.

DURVAL, Carolina. Como escolher um sistema de ordem de serviço para assistência técnica? GestãoClick, 2026. Disponível em: https://gestaoclick.com.br/blog/ordem-de-servico-para-assistencia-tecnica/  Acesso em: 17 ago. 2026.

MAP-OS. Como organizar uma assistência técnica: guia prático. Blog MAP-OS, 2026. Disponível em: https://ordemdeservico.com.br/blog/como-organizar-assistencia-tecnica/

Acesso em: 17 ago. 2026.

SEBRAE - SERVIÇO BRASILEIRO DE APOIO ÀS MICRO E PEQUENAS EMPRESAS. Como fazer a gestão do pequeno negócio. Disponível em: https://meuatendimento.sebrae.com.br/

Acesso em: 17 ago. 2026.

SEBRAE - SERVIÇO BRASILEIRO DE APOIO ÀS MICRO E PEQUENAS EMPRESAS. Fluxo de processos para MEI: aprenda a organizar as rotinas. Disponível em: https://meuatendimento.sebrae.com.br/ Acesso em: 17 ago. 2026.

# 10 FERRAMENTAS E TECNOLOGIAS

Para o desenvolvimento e a implementação do sistema, será utilizado um conjunto de ferramentas e tecnologias atualizadas e adequadas à proposta de uma aplicação web responsiva (Single Page Application - SPA). A escolha dessa arquitetura visa garantir escalabilidade, segurança e uma manutenção simplificada, dividindo o ecossistema do projeto em interface de usuário, servidor, persistência de dados, versionamento e integrações externas.

## 10.1 Front-end (Interface de Usuário)

React: Biblioteca JavaScript baseada em componentes, responsável pela construção da interface do usuário. A escolha do React garante uma navegação fluida em formato SPA e uma clara separação de responsabilidades na camada visual.

HTML5, CSS3 e JavaScript: Tecnologias fundamentais para a estruturação semântica, estilização e interatividade das páginas web, operando em conjunto com o framework principal.

Chart.js: Biblioteca gráfica em JavaScript utilizada na Visão geral gerencial, permitindo a visualização de métricas como o desempenho mensal e as ordens por status.

Tailwind CSS e tabelas próprias em React: a estilização da interface utiliza Tailwind CSS, e as listagens de clientes, estoque e ordens de serviço são tabelas construídas em React, com busca, filtros e paginação.

## 10.2 Back-end (Servidor)

Node.js: Ambiente de execução JavaScript server-side, escolhido por sua arquitetura de processamento assíncrono de alto desempenho, ideal para lidar com múltiplas requisições simultâneas oriundas da plataforma.

Express.js: Framework minimalista para Node.js, utilizado para a estruturação das rotas da API RESTful, organizada em camadas (rotas, middlewares, serviços e utilitários), gerenciando o fluxo entre o front-end e o banco de dados.

JWT (JSON Web Tokens): Padrão de mercado para a autenticação segura de usuários, com sessão válida por 24 horas a partir do login. É o responsável por validar as sessões dos funcionários e garantir que as rotas da aplicação estejam protegidas contra acessos não autorizados, com isolamento dos dados por empresa.

## 10.3 Banco de Dados e Modelagem

PostgreSQL (Supabase): Sistema de Gerenciamento de Banco de Dados Relacional, adotado para centralizar e garantir a integridade dos dados cruzados, como o histórico de manutenções, as movimentações de estoque e os vínculos entre clientes, peças e ordens de serviço. O acesso é feito pelo back-end, sem exposição direta do banco ao navegador.

Modelagem e versionamento do esquema: o esquema físico do banco é mantido em arquivos SQL versionados no repositório (pasta infoTestes, em sequência de versões) e aplicado pelo SQL Editor do Supabase, registrando a evolução das tabelas de clientes, ordens de serviço, estoque e configurações.

## 10.4 Versionamento e Hospedagem

Git e GitHub: O Git atua como o sistema de controle de versão principal para o código-fonte e para esta documentação, enquanto o GitHub serve como o repositório remoto central, viabilizando o versionamento contínuo e a colaboração simultânea entre os membros do grupo. A hospedagem da aplicação (front-end e back-end) é feita na plataforma Railway, com publicação automática a partir da branch principal do repositório, e o banco de dados PostgreSQL fica no Supabase.

## 10.5 APIs e Integrações Externas

API ViaCEP: Web service gratuito e de alto desempenho integrado ao cadastro da empresa. Ele permite o preenchimento automático dos dados de endereço a partir da digitação do CEP, otimizando o tempo de atendimento e evitando erros de digitação; a extensão para os demais cadastros é proposta de expansão futura. Para o envio dos códigos de verificação da troca de login e senha, o back-end utiliza um serviço de e-mail transacional (Resend), configurado por variáveis de ambiente.

# 11 ESTUDO DE CONCORRENTES

Para garantir a viabilidade comercial e a aderência do sistema ao mercado de assistências técnicas, foi realizado um estudo de soluções já existentes. A análise de concorrentes e de sistemas de mercado permite identificar falhas nos softwares atuais, barreiras de acesso e oportunidades de melhoria, definindo o diferencial competitivo do nosso projeto para o público-alvo de micro e pequenas empresas.

## 11.1 Concorrentes e Sistemas de Mercado Mapeados

Com base na pesquisa de mercado e no referencial teórico levantado, destacam-se quatro perfis de sistemas de gestão:

Sistemas ERP de Grande Porte (Ex: SAP): O SAP é o sistema de gestão empresarial líder global, amplamente utilizado por médias e grandes empresas para integrar todos os departamentos (finanças, RH, logística, produção).

GestãoClick / Nuvem ERP: Sistemas ERP de médio e pequeno porte que operam em nuvem e possuem módulos genéricos de Ordem de Serviço acoplados à gestão financeira e fiscal.

Map-OS: Um sistema de código aberto (Open Source) popular no Brasil, voltado especificamente para o controle de Ordens de Serviço.

SHOficina: Um dos softwares mais tradicionais do mercado para assistências, sendo um sistema do tipo Desktop (instalado localmente na máquina).

## 11.2 Análise de Pontos Fortes e Fracos

Sistemas ERP Corporativos (SAP):

Pontos Fortes: Altamente robustos, escaláveis, padronizados globalmente e capazes de gerenciar operações complexas de ponta a ponta com extrema segurança.

Pontos Fracos (para o nosso nicho): Completamente inviáveis para uma pequena assistência técnica. Possuem custos de licenciamento altíssimos, exigem infraestrutura dedicada, treinamento exaustivo e equipes terceirizadas para implementação e suporte.

Sistemas ERP Generalistas (GestãoClick):

Pontos Fortes: São completos, possuindo integração fiscal, contábil e múltiplos canais de venda.

Pontos Fracos: Por serem generalistas, a curva de aprendizado é alta. A interface possui muitas opções irrelevantes para uma pequena assistência de bairro, poluindo a tela. Além disso, as mensalidades pesam no orçamento de microempreendedores.

Map-OS:

Pontos Fortes: É gratuito em sua versão base e focado exclusivamente no fluxo de assistências técnicas.

Pontos Fracos: Exige conhecimento técnico do usuário para realizar a instalação e hospedagem em um servidor próprio, criando uma barreira de entrada técnica. A interface de usuário (UX/UI) carece de modernização.

Sistemas Desktop (SHOficina):

Pontos Fortes: Robustez e funcionamento offline. Histórico consolidado de mercado.

Pontos Fracos: Preso à máquina física, impossibilitando que o gestor acompanhe a assistência de casa ou pelo smartphone. Design defasado e sem responsividade web.

## 11.3 Diferencial Competitivo do Sistema

O sistema posiciona-se como uma alternativa SaaS (Software as a Service) de nicho. Diferente de um sistema corporativo massivo como o SAP ou generalista como o GestãoClick, o Neural não tenta gerenciar toda a complexidade contábil e de RH de uma grande empresa. Seu foco é a simplicidade e agilidade do balcão de pequenas oficinas (criação rápida de OS, controle de garantia e controle de estoque com movimentações registradas).

E diferente do Map-OS, ele será entregue "pronto para uso" na nuvem, sem exigir que o dono da assistência saiba configurar servidores. O diferencial é a interface limpa, navegação rápida e foco exclusivo na dor principal das assistências de bairro, democratizando a tecnologia gerencial.

# 12 VALOR GASTO E VALOR GANHO (CUSTOS E PRECIFICAÇÃO)

Este capítulo apresenta a análise financeira do sistema, considerando os investimentos necessários para o desenvolvimento, os custos de infraestrutura tecnológica e a estratégia de comercialização por meio de planos de assinatura. A projeção foi elaborada considerando um período de desenvolvimento de quatro meses e um investimento total limitado a aproximadamente R$ 60.000,00.

Além dos custos iniciais, são apresentados os valores estimados para a manutenção da plataforma após seu lançamento, os preços dos planos de assinatura e cenários de faturamento de acordo com a quantidade de empresas clientes. O objetivo é demonstrar a viabilidade econômica do projeto, sua capacidade de crescimento e a possibilidade de recuperação do investimento realizado.

## 12.1 Estrutura de Custos (Valor Gasto)

Para adequar o projeto ao orçamento estabelecido, os custos foram organizados em duas categorias: investimento inicial para desenvolvimento e despesas operacionais após o lançamento. O desenvolvimento será realizado ao longo de quatro meses por uma equipe composta por cinco desenvolvedores júnior, em regime de dedicação parcial, estimada em aproximadamente 20 horas semanais por profissional.

Custos de Desenvolvimento e Infraestrutura Física (Período de 4 Meses)

● Salário Base da Equipe (5 Desenvolvedores Júnior): Para manter o orçamento do projeto dentro do limite financeiro estabelecido, considera-se uma remuneração mensal de R$ 1.700,00 por desenvolvedor, considerando a dedicação parcial durante o período de desenvolvimento. Dessa forma, o custo mensal com salários-base será de R$ 8.500,00, totalizando R$ 34.000,00 ao longo dos quatro meses.

● Encargos e Benefícios (Estimativa de 70% sobre os salários): Para estimar os custos adicionais relacionados à remuneração da equipe, considera-se um acréscimo de 70% sobre os salários-base, contemplando uma provisão para encargos trabalhistas, FGTS, contribuições patronais, férias, 13º salário e benefícios. Esse percentual representa uma estimativa de planejamento, podendo variar conforme o regime de contratação e as condições efetivamente adotadas. O custo mensal estimado será de R$ 5.950,00, totalizando R$ 23.800,00 durante os quatro meses.

● Equipamentos de Trabalho: Para reduzir o investimento inicial e respeitar o limite financeiro do projeto, será considerada a utilização de computadores e notebooks próprios dos integrantes da equipe ou de equipamentos já disponíveis. Portanto, não será necessária a aquisição de novas estações de trabalho, resultando em um custo estimado de R$ 0,00 para essa categoria.

● Conectividade (Internet): Será considerado um plano de internet de fibra óptica, com custo estimado de R$ 150,00 mensais, utilizado durante todo o período de desenvolvimento. Ao longo dos quatro meses, o investimento será de R$ 600,00.

Resumo do Investimento de Desenvolvimento (4 Meses)

● Salários dos cinco desenvolvedores: R$ 8.500,00 mensais e R$ 34.000,00 no período.

● Encargos e benefícios estimados (70%): R$ 5.950,00 mensais e R$ 23.800,00 no período.

● Equipamentos de trabalho: R$ 0,00, considerando a utilização de equipamentos próprios ou já disponíveis.

● Internet: R$ 150,00 mensais e R$ 600,00 no período.

Dessa forma, o investimento previsto para o desenvolvimento do sistema será de R$ 58.400,00, mantendo-se abaixo do limite máximo aproximado de R$ 60.000,00. A diferença de R$ 1.600,00 representa uma pequena margem de reserva para eventuais ajustes ou despesas imprevistas durante a execução do projeto.

Observação sobre o orçamento: essa projeção depende da utilização de equipamentos já disponíveis e da dedicação parcial da equipe. A aquisição de novos computadores ou a ampliação da carga horária dos desenvolvedores exigirá uma revisão do orçamento.

Custos Fixos Mensais de Operação em Nuvem (Pós-Lançamento)

Após a conclusão do desenvolvimento e a disponibilização do sistema para os clientes, serão necessários recursos de infraestrutura em nuvem para manter a aplicação funcionando. Como se trata de uma plataforma web, os principais custos estarão relacionados à hospedagem do back-end, ao banco de dados, à disponibilização da interface e ao registro do domínio.

Para a estimativa inicial, serão considerados serviços de hospedagem de entrada, adequados a uma operação de pequeno porte. Os valores apresentados são referências para planejamento e poderão sofrer alterações conforme o fornecedor contratado e o crescimento da quantidade de usuários.

● Hospedagem da aplicação (Railway): Para manter o front-end e a API desenvolvidos em React e Node.js disponíveis, será considerada uma despesa aproximada de R$ 40,00 mensais, correspondente a um plano inicial de hospedagem.

● Hospedagem do Banco de Dados (PostgreSQL no Supabase): Será considerado um serviço de banco de dados relacional em nuvem, com recursos básicos de armazenamento e segurança, estimado em R$ 30,00 mensais.

● Publicação e atualizações: a publicação é automática a partir do repositório no GitHub, sem custo adicional estimado nesta projeção (R$ 0,00 mensais).

● Domínio (.com.br): O registro do domínio comercial será estimado em R$ 40,00 por ano, representando aproximadamente R$ 3,33 mensais.

Assim, o custo fixo mensal estimado para manter a infraestrutura inicial será de R$ 73,33.

Essa estrutura representa uma configuração inicial de baixo custo, adequada para validar a operação comercial e atender às primeiras empresas cadastradas. Entretanto, o crescimento da quantidade de clientes, do volume de ordens de serviço e do armazenamento de informações poderá exigir a ampliação dos recursos contratados.

Os custos de infraestrutura após o lançamento são despesas operacionais recorrentes e, portanto, não estão incluídos no investimento inicial de desenvolvimento de R$ 58.400,00.

## 12.2 Definição do Preço de Venda (Modelo de Assinatura)

O modelo comercial do sistema será baseado em assinaturas mensais, permitindo que empresas de assistência técnica utilizem a plataforma mediante o pagamento de uma mensalidade. A estratégia de precificação foi organizada em dois planos, buscando atender tanto estabelecimentos de pequeno porte quanto empresas que necessitam de recursos mais amplos para gerenciar suas operações.

Os valores definidos para a comercialização do sistema serão:

● Plano Básico (R$ 159,00 por mês): destinado principalmente a assistências técnicas de pequeno porte ou empresas que estão iniciando suas atividades e precisam organizar seus processos operacionais. Disponibiliza os recursos essenciais para o gerenciamento de clientes, equipamentos, ordens de serviço e controle operacional, com equipe ilimitada de administradores e técnicos, garantia automática e capacidade de até 100 ordens de serviço por mês.

● Plano Avançado (R$ 259,00 por mês): destinado a assistências técnicas com maior volume de atendimentos ou que necessitam de ferramentas adicionais para administrar suas atividades. Além dos recursos do Plano Básico, também com equipe ilimitada, oferece ordens de serviço ilimitadas, visão geral, controle de estoque com peças vinculadas à OS (reserva em "Em Atendimento" e baixa automática na conclusão), relatórios avançados e importação e exportação de dados.

Os dois planos incluem acesso ao sistema, atualizações e suporte dentro das condições estabelecidas pela empresa responsável pela plataforma. A diferenciação entre eles permite atender diferentes necessidades operacionais, mantendo uma estrutura comercial simples e previsível.

A adoção do modelo de assinatura também proporciona uma receita recorrente para o negócio, facilitando o planejamento financeiro e permitindo que os custos de infraestrutura e manutenção sejam distribuídos entre os clientes ativos.

## 12.3 Projeção de Valor Ganho, Lucratividade e Retorno do Investimento

A receita do sistema será gerada pelas mensalidades pagas pelas empresas contratantes. Como se trata de uma plataforma SaaS (Software as a Service), diferentes empresas poderão utilizar a mesma estrutura tecnológica, permitindo que a receita aumente conforme a quantidade de assinantes cresce, sem que os custos de infraestrutura necessariamente aumentem na mesma proporção.

Para elaborar as projeções financeiras, será considerada uma distribuição estimada de clientes em que 70% contratam o Plano Básico e 30% contratam o Plano Avançado.

Com base nos preços definidos, o ticket médio mensal estimado será de R$ 189,00 por empresa, conforme o cálculo:

● Plano Básico: 70% × R$ 159,00 = R$ 111,30.

● Plano Avançado: 30% × R$ 259,00 = R$ 77,70.

● Ticket médio estimado: R$ 189,00 por cliente ao mês.

Cenário Inicial de Operação (10 Clientes)

Considerando a entrada inicial de 10 assistências técnicas, distribuídas entre sete clientes do Plano Básico e três clientes do Plano Avançado, a receita mensal será calculada da seguinte maneira:

● 7 clientes no Plano Básico: 7 × R$ 159,00 = R$ 1.113,00.

● 3 clientes no Plano Avançado: 3 × R$ 259,00 = R$ 777,00.

● Receita bruta mensal: R$ 1.890,00.

Descontando o custo estimado de infraestrutura de R$ 73,33 mensais, obtém-se o seguinte resultado:

● Receita bruta mensal: R$ 1.890,00.

● Custo de infraestrutura: R$ 73,33.

● Saldo operacional estimado: R$ 1.816,67 mensais.

Nesse cenário, a receita proveniente de dez empresas já seria suficiente para cobrir os custos básicos de hospedagem e manutenção da infraestrutura em nuvem. Considerando exclusivamente esse saldo operacional e supondo que ele seja integralmente destinado à recuperação do investimento inicial de R$ 58.400,00, o prazo estimado para recuperar o valor investido seria de aproximadamente 32 meses.

Cenário de Expansão Regional (100 Clientes)

Em um cenário de expansão regional, considerando a conquista de 100 empresas clientes, sendo 70 contratantes do Plano Básico e 30 do Plano Avançado, a receita mensal seria:

● 70 clientes no Plano Básico: 70 × R$ 159,00 = R$ 11.130,00.

● 30 clientes no Plano Avançado: 30 × R$ 259,00 = R$ 7.770,00.

● Receita bruta mensal: R$ 18.900,00.

Com o crescimento da base de usuários, estima-se que os custos de infraestrutura sejam ampliados para aproximadamente R$ 300,00 mensais, considerando a necessidade de maior capacidade de processamento, armazenamento e tráfego de dados.

Dessa forma:

● Receita bruta mensal: R$ 18.900,00.

● Custo estimado de infraestrutura: R$ 300,00.

● Saldo operacional estimado: R$ 18.600,00 mensais.

Nesse cenário, caso o saldo operacional seja destinado integralmente à recuperação do investimento inicial, o valor de R$ 58.400,00 poderá ser recuperado em aproximadamente 3,1 meses de operação.

Cenário Consolidado (200 Clientes)

Em um cenário de maior consolidação comercial, considerando 200 empresas clientes, sendo 140 contratantes do Plano Básico e 60 do Plano Avançado, a receita mensal projetada será:

● 140 clientes no Plano Básico: 140 × R$ 159,00 = R$ 22.260,00.

● 60 clientes no Plano Avançado: 60 × R$ 259,00 = R$ 15.540,00.

● Receita bruta mensal: R$ 37.800,00.

Para atender a esse volume de clientes, estima-se um custo de infraestrutura de aproximadamente R$ 500,00 mensais, considerando possíveis ampliações dos recursos de hospedagem, banco de dados e armazenamento.

O resultado financeiro estimado será:

● Receita bruta mensal: R$ 37.800,00.

● Custo estimado de infraestrutura: R$ 500,00.

● Saldo operacional estimado: R$ 37.300,00 mensais.

Nesse cenário, mantendo-se a mesma premissa de destinação integral do saldo operacional para recuperar o investimento inicial, o valor de R$ 58.400,00 poderá ser recuperado em aproximadamente 1,6 mês de operação.

Comparativo dos Cenários Financeiros

● 10 clientes: 7 no Plano Básico e 3 no Plano Avançado; receita bruta mensal de R$ 1.890,00; infraestrutura estimada em R$ 73,33; saldo operacional de R$ 1.816,67; retorno estimado em 32,1 meses.

● 100 clientes: 70 no Plano Básico e 30 no Plano Avançado; receita bruta mensal de R$ 18.900,00; infraestrutura estimada em R$ 300,00; saldo operacional de R$ 18.600,00; retorno estimado em 3,1 meses.

● 200 clientes: 140 no Plano Básico e 60 no Plano Avançado; receita bruta mensal de R$ 37.800,00; infraestrutura estimada em R$ 500,00; saldo operacional de R$ 37.300,00; retorno estimado em 1,6 mês.

Observação: os prazos de retorno consideram o investimento inicial de R$ 58.400,00 e a destinação integral do saldo operacional para sua recuperação. São projeções simplificadas, não garantias de faturamento ou de retorno.

## 12.4 Análise de Viabilidade Financeira

A análise dos cenários demonstra que o modelo de assinatura apresenta potencial de escalabilidade, uma vez que a receita recorrente aumenta conforme novas empresas passam a utilizar o sistema. A estrutura de hospedagem inicial possui um custo relativamente reduzido em comparação à receita projetada, permitindo que a operação comece com uma quantidade pequena de clientes e seja ampliada gradualmente conforme a demanda.

O investimento inicial estimado em R$ 58.400,00 contempla os custos de remuneração da equipe de desenvolvimento, a provisão de encargos e benefícios e a conectividade necessária durante os quatro meses de execução. Esse valor respeita o limite máximo aproximado de R$ 60.000,00 estabelecido para o projeto.

Com os planos definidos em R$ 159,00 e R$ 259,00, o ticket médio projetado de R$ 189,00 permite que a plataforma gere receita recorrente e amplie sua capacidade de recuperação do investimento conforme sua carteira de clientes cresce.

É importante destacar que os saldos operacionais apresentados representam a diferença entre a receita bruta e os custos estimados de infraestrutura. Eles não devem ser interpretados como lucro líquido definitivo, pois ainda poderão existir despesas com tributos, taxas de processamento de pagamentos, suporte ao cliente, marketing, serviços de comunicação, manutenção técnica e outras atividades administrativas. Esses valores deverão ser considerados em um planejamento financeiro mais detalhado, de acordo com a estrutura efetivamente adotada pela empresa.

Conforme a quantidade de empresas clientes ultrapassar os primeiros níveis de utilização, será necessário acompanhar o desempenho da aplicação e avaliar possíveis ampliações dos recursos de hospedagem e banco de dados. Mesmo com esses aumentos, a expectativa é que a receita recorrente acompanhe o crescimento da operação, desde que a precificação e os custos sejam monitorados continuamente.

Portanto, considerando o investimento inicial limitado a aproximadamente R$ 60.000,00, o prazo de desenvolvimento de quatro meses e o modelo de assinaturas mensais, o projeto apresenta potencial de viabilidade econômica. A combinação dos dois planos comerciais permite atender empresas com diferentes necessidades, enquanto a estrutura SaaS possibilita ampliar a base de clientes e gerar receitas recorrentes, criando condições para a sustentabilidade financeira e a evolução contínua do sistema.

# 13 FUNDAMENTAÇÃO APLICADA

A fundamentação aplicada deste trabalho conecta os problemas operacionais das pequenas assistências técnicas com as escolhas técnicas e de negócios feitas para o Sistema. O objetivo é mostrar como as ferramentas utilizadas resolvem, na prática, as falhas de gestão, perda de histórico e falta de controle financeiro apontadas nas pesquisas.

13.1. Transformação Digital no Atendimento de Balcão e Usabilidade O uso de papel, planilhas e mensagens avulsas atrasa o atendimento e causa a perda do histórico dos clientes. Para resolver isso, o sistema centraliza as informações em uma interface rápida, pensada para o uso diário no balcão da assistência. A tela do usuário foi desenvolvida em React como uma Single Page Application (SPA). Isso significa que o sistema atualiza as informações sem precisar recarregar a página inteira a cada clique. Essa agilidade, somada ao preenchimento automático de endereços pela API ViaCEP, acelera o cadastro de clientes e a abertura da Ordem de Serviço (OS), reduzindo filas e padronizando os dados.

13.2. Integridade Relacional e Rastreabilidade Operacional O controle de peças e custos é essencial para a saúde da empresa. Para garantir isso no código, o projeto utiliza o banco de dados relacional PostgreSQL, hospedado no Supabase. Esse modelo foi escolhido porque cria vínculos seguros entre os dados; ou seja, ele não permite que as informações de Clientes, Equipamentos, Estoque e Ordens de Serviço fiquem desconectadas ou perdidas. Na prática, essa estrutura sustenta regras de negócio importantes:

Movimentações de Estoque Registradas: entradas, saídas e ajustes de peças são registrados com histórico, e o sistema alerta quando o saldo atinge o estoque mínimo. Isso evita a falta de materiais na bancada e ajuda a saber quando é hora de comprar mais peças. As peças vinculadas à OS (plano Avançado) são reservadas enquanto ela está "Em Atendimento" — saldo disponível é o físico menos o reservado, sem baixar o físico — e a conclusão consome a reserva com baixa definitiva e movimentação de saída vinculada à OS, rastreável no histórico e sem dupla baixa.

Andamento Correto da OS: o servidor valida as transições de status e bloqueia que uma OS seja marcada como "Concluída" sem antes passar pelas etapas de orçamento, aprovação e atendimento. Isso garante um controle real do fluxo e do tempo de conserto, com o histórico de cada mudança registrado.

Controle de Garantia: cada OS registra o prazo e o término da garantia do serviço. Ao abrir uma nova OS, o sistema procura automaticamente OS concluída do mesmo cliente com o mesmo identificador de equipamento normalizado dentro do prazo registrado e, encontrando, classifica o retorno como garantia nos dois planos, vinculando à OS de origem, zerando a mão de obra (peças cobradas normalmente), notificando o gerente e exibindo selo/banner; sem identificador válido, não há classificação automática, e a OS de garantia preserva o término original, sem reiniciar o prazo.

13.3. Arquitetura de Servidor, Padrões e Segurança da Informação Para que vários técnicos e administradores usem o sistema ao mesmo tempo sem travamentos, o servidor (back-end) foi construído em Node.js com o framework Express.js, organizado em camadas (rotas, middlewares, serviços e utilitários), com as regras de negócio e as permissões de cada plano verificadas no servidor. Como o Node.js processa tarefas de forma assíncrona, atividades mais pesadas, como gerar relatórios e exportar tabelas, não deixam o uso diário do sistema lento. A segurança dos dados de cada empresa é feita por meio de autenticação com tokens JWT (JSON Web Tokens), com sessão válida por 24 horas e isolamento dos dados por empresa, garantindo que apenas usuários permitidos acessem o painel. A troca de login e de senha exige código de verificação enviado por e-mail, e as mudanças de status e os comentários de cada OS ficam registrados com autor e data.

13.4. Posicionamento Estratégico (SaaS) e Viabilidade Econômica A análise de mercado mostrou que sistemas de gestão grandes são caros e difíceis de usar, pois têm muitos recursos que uma pequena assistência não precisa. Por outro lado, sistemas específicos antigos costumam exigir instalação nos computadores da loja ou configuração complexa de servidores. O Neural resolve esse problema funcionando totalmente na nuvem, no modelo comercial SaaS (Software as a Service), com a aplicação hospedada na Railway e o banco de dados PostgreSQL no Supabase. Ao escolher tecnologias modernas, os custos mensais de manutenção ficam baixos (estimados em R$ 73,33). Essa economia na infraestrutura garante que o sistema fique disponível 24 horas por dia e permite cobrar uma assinatura acessível do dono da assistência (R$ 159,00 no Plano Básico ou R$ 259,00 no Plano Avançado por loja, com equipe ilimitada nos dois planos). Assim, o projeto se mostra tecnicamente robusto e com ótimo potencial financeiro no mercado local.

# 14 ESTADO ATUAL DO SISTEMA E EVOLUÇÃO

Este capítulo registra o estado atual do Neural e a forma como a documentação acompanha a evolução do sistema. O sistema está publicado na nuvem (aplicação na Railway e banco de dados PostgreSQL no Supabase) e pode ser acessado pelo navegador do computador e do celular, inclusive como aplicativo web instalável.

## 14.1 Funcionalidades atuais

Na versão atual, o sistema reúne: cadastro de clientes, fornecedores e equipe (administradores e técnicos, sem limite de quantidade nos dois planos); ordens de serviço com fluxo de status validado (incluindo o avanço para a próxima etapa direto na lista de OS, com confirmação, os filtros rápidos de status visíveis acima da lista e a idade de cada OS aberta exibida abaixo do número na lista, com destaque a partir de sete dias, e o técnico responsável exibido abaixo do cliente na lista, com destaque para OS aberta sem responsável; em todas as listagens, a busca fica visível abaixo do título e acima dos Filtros, com botão de limpar de um toque dentro da busca mantendo os demais filtros, e quando a busca/filtros não encontram nada a listagem informa e oferece o botão "Limpar busca e filtros" para voltar à lista completa, e o painel de filtros traz quatro colunas gerais de cada tabela (OS: cliente, equipamento, status e tipo, além do período; Clientes: nome, CPF/CNPJ, telefone e e-mail; Estoque: nome, categoria, fornecedor e situação de estoque; Fornecedores: nome jurídico, CNPJ, produtos e contato; Equipe: nome, login, cargo e contato)), comentários, histórico de mudanças e total transparente (mão de obra + peças − desconto = valor líquido, recalculado no servidor); garantia automática nos dois planos, com classificação do retorno na abertura, vínculo à OS de origem, mão de obra zerada, notificação ao gerente e selo/banner, preservando o término original; peças vinculadas à OS com quantidade e preço unitário, reserva atômica em "Em Atendimento", liberação ao sair desse status e baixa definitiva na conclusão com movimentação rastreável (plano Avançado; no Básico a seção de peças aparece travada com caminho de upgrade, e vínculos/reservas anteriores a um downgrade são honrados até concluir ou cancelar); orçamentos registrados e aprovados dentro do fluxo da OS; controle de estoque com movimentações de entrada, saída e ajuste, histórico e alerta de estoque mínimo, com destaque na lista para peça sem estoque ou no/abaixo do mínimo (plano Avançado); visão geral gerencial com indicadores e gráficos (plano Avançado); relatórios avançados em PDF e Excel, com o logo e os dados da empresa emissora (plano Avançado); importação de clientes por arquivo CSV e exportação de dados (plano Avançado); configurações da empresa e das regras de operação; perfil do usuário com foto e dados próprios; troca de login e de senha com código de verificação por e-mail; notificações internas; e suporte. As permissões de cada plano são verificadas no servidor, e não apenas escondidas na tela, e os cadastros recusam campo com tipo ou tamanho inválido e e-mail inválido com erro claro, sem gravar valor errado nem gerar erro interno.

## 14.2 Planos e implantação comercial

Os planos vigentes são o Básico, de R$ 159,00 por mês, com os recursos essenciais, garantia automática e capacidade de até 100 ordens de serviço por mês, e o Avançado, de R$ 259,00 por mês, com ordens de serviço ilimitadas, visão geral, controle de estoque (incluindo peças vinculadas à OS, com reserva e baixa automática), relatórios avançados e importação e exportação de dados. A equipe é ilimitada nos dois planos. A estrutura de planos, a troca de plano pelo gerente e a verificação de acesso já estão implementadas; a integração com gateway de pagamento para cobrança real é etapa posterior de implantação e, até lá, o fluxo de pagamento é identificado na tela como simulação, sem cobrança real.

## 14.3 Evoluções futuras

São propostas de expansão futura, ainda não presentes na versão atual: agenda de atendimentos; minuta automática de pedido de compra; trilha de auditoria completa e imutável; recuperação de senha pelo fluxo "esqueci minha senha"; catálogo próprio de serviços e de equipamentos; integração fiscal para emissão de nota fiscal; automação de mensagens via WhatsApp; e módulos completos de gestão financeira. Cada evolução, quando implementada, deve ser registrada nesta documentação.

## 14.4 Documentação versionada junto ao sistema

Esta documentação é mantida no mesmo repositório de código do sistema, na pasta documentacao, junto a uma cópia em texto (Markdown) para leitura e comparação de alterações. A regra adotada pelo grupo é que toda alteração relevante no sistema atualize também a documentação, de forma que o documento e o sistema permaneçam coerentes entre si. O esquema do banco de dados segue a mesma prática, versionado na pasta infoTestes em sequência de versões.
