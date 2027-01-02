# Neural — Especificação técnica

## Perfis, planos e migração

- Perfis autorizados finais: `MASTER`, `GERENTE` e `TECNICO`. Os perfis legados são convertidos pela migration `002_planos_perfis.sql`.
- MASTER pertence à empresa interna reservada "Neural – Sistema" e usa `X-Empresa-Id` para operar uma empresa cliente.
- Planos (documentação comercial): `BASICO` (plano básico) custa R$ 159,00/mês, com os recursos essenciais — clientes, equipamentos, ordens de serviço, fornecedores, equipe e controle operacional — até 100 OS por mês; `PRO` (plano avançado) custa R$ 259,00/mês e adiciona Visão geral, controle de estoque, relatórios avançados (PDF/Excel), importação/exportação de dados e OS ilimitadas. A matriz vive em `backend/src/config/plans.js` e é enforced no backend via `requireFeature` (dashboard, estoque, relatorios, exportacao, importacao); a tela apenas reflete. Troca de plano é do gerente (Meu perfil), pelo checkout simulado rotulado; downgrade não apaga dados e é bloqueado se o mês já passou de 100 OS. A garantia automática vale nos dois planos; vínculo de peças à OS, reserva e baixa acompanham o módulo de estoque (Avançado) — no Básico a seção de peças aparece travada com caminho de upgrade, e vínculos/reservas existentes antes de um downgrade são honrados até concluir/cancelar, sem apagar dados. Equipe (administradores e técnicos) é ilimitada nos dois planos — decisão do Lucas em 2026-12-15; não há trava de quantidade de usuários/técnicos em nenhum plano.
- Assinaturas das empresas existentes foram migradas para `PRO/ACTIVE` pelo backfill `MIGRACAO`.
- O pagamento atual é simulado. Qualquer chamada HTTP ao cadastro público pode criar uma assinatura simulada; o gateway real deve substituir esse fluxo por confirmação de pagamento antes de ativar `ACTIVE`.

Este documento consolida as regras de negócio, critérios não funcionais, estados da OS, contratos HTTP e schema alvo do Neural. O schema SQL abaixo é uma **especificação de referência para uma instalação nova**; não é uma migração automática do banco existente. Antes de aplicá-lo em ambiente com dados, deve ser criada e validada uma migração específica.

## Estado de implementação e documentação

Este arquivo é a especificação técnica de referência. Nem tudo que está especificado abaixo já está implementado: onde houver divergência, vale o comportamento do código publicado, e a especificação deve ser corrigida. Os perfis vigentes são apenas `MASTER`, `GERENTE` e `TECNICO` (rótulos legados como `ADMIN`/`ATENDENTE` nas rotas são mapeados para eles), e regras como agenda de atendimentos, minuta automática de pedido de compra, trilha de auditoria completa/imutável, notificação de login por e-mail e contratos de pagamento/webhook (gateway de cobrança real, etapa posterior) descrevem o alvo, ainda não o estado atual. Garantia automática e reserva/baixa automática de peças vinculadas à OS, antes listadas como alvo, estão implementadas (RN06–RN09 abaixo).

Estado atual resumido: aplicação React/Vite + Express publicada na Railway (front-end e back-end), banco PostgreSQL no Supabase, aplicativo web instalável (PWA), sessão JWT de 24 horas, Meu perfil somente do usuário (foto e linhas clicáveis de nome/telefone/e-mail/plano), Dados da empresa como primeira categoria das Configurações (gerente/Master), notificações internas, avanço da OS para a próxima etapa direto na lista (Orçar/Aprovar/Iniciar/Concluir/Retomar, com confirmação e as mesmas transições/efeitos de estoque validados no servidor; cancelar continua na edição), filtros rápidos de status visíveis acima da lista de OS (um toque, sincronizados com o filtro de status do painel de filtros), idade de cada OS aberta abaixo do número na lista (destaque a partir de 7 dias; concluída/cancelada não mostra), técnico responsável abaixo do cliente na lista de OS (OS aberta sem responsável ganha destaque "Sem responsável"), destaque na lista de Estoque & Peças para peça sem estoque ou no/abaixo do estoque mínimo, validação de entrada nos cadastros (tipo/tamanho de campo e e-mail inválidos recusados com erro claro no servidor, sem erro interno), busca visível abaixo do título e acima dos Filtros em todas as listagens (com botão de limpar de um toque dentro da busca, mantendo os demais filtros; quando a busca/filtros não encontram nada, a listagem diz isso e oferece o botão "Limpar busca e filtros" para voltar à lista completa, e as ações de estado vazio/erro são botões com alvo de toque de 44px), com filtros por quatro colunas gerais em cada tabela (OS: cliente, equipamento, status e tipo, além do período; Clientes: nome, CPF/CNPJ, telefone e e-mail; Estoque: nome, categoria, fornecedor e situação de estoque; Fornecedores: nome jurídico, CNPJ, produtos e contato; Equipe: nome, login, cargo e contato), garantia automática nos dois planos (classificação do retorno na abertura, mão de obra zerada, vínculo à OS de origem, notificação ao gerente, selo/banner e término original preservado), peças vinculadas à OS com total transparente recalculado no servidor, reserva atômica em `Em Atendimento`, liberação ao sair desse status e baixa definitiva na conclusão com movimentação vinculada à OS (plano Avançado; no Básico a seção de peças é travada com caminho de upgrade e vínculos/reservas anteriores a um downgrade são honrados), importação de clientes por CSV e relatórios/exportação apenas no plano Avançado, troca de login/senha com código de verificação por e-mail (Resend, depende de configuração de ambiente) cobrança ainda simulada e rotulada como tal, cabeçalhos de segurança na API e na página (sem `X-Powered-By`), CORS restrito às origens configuradas sem erro 500 para origem fora da lista, health sem detalhe interno do banco e limite de tentativas de autenticação por IP real atrás do proxy (último item do `X-Forwarded-For`). As migrações `003_empresa_configuracoes`, `004_codigos_verificacao` e `005_foto_usuario` precisam ser aplicadas no banco de produção; até lá, as partes afetadas retornam erro honesto. A migration `006_garantia_reserva_pecas.sql` é endurecimento idempotente (colunas-cache de totais `valor_mao_de_obra`/`valor_pecas`, check de status de reserva, unicidade de peça por OS e índices): garantia, reserva, baixa e totais funcionam sem ela, pois as tabelas `itens_os`/`reservas_estoque` já existiam e a fonte da verdade é `ordens_servico.subtotal` + `itens_os`. O esquema completo para base vazia é `backend/src/db/schema.sql`, espelhado em `infoTestes/schema_banco_1.5.txt` (não aplicar inteiro em base existente; produção roda só migrations).

A documentação do TCC vive em `documentacao/` neste repositório. Regra do projeto: toda alteração relevante no sistema atualiza também a documentação (TCC e este arquivo) no mesmo commit, para documento e sistema permanecerem coerentes.


## 1. Regras de Negócio Consolidadas (RNs)

### RN01 — IDs e multi-tenancy

- As chaves primárias são `BIGINT` gerado por identidade (`GENERATED BY DEFAULT AS IDENTITY` no PostgreSQL), persistidas sem prefixo. São identificadores técnicos, não editáveis e não reiniciados por empresa.
- A unicidade da chave técnica é global entre tenants dentro da respectiva entidade/tabela; IDs de tabelas diferentes podem ter o mesmo valor numérico. IDs de negócio, como `numero_os`, são isolados por `id_empresa`. O prefixo distingue entidades na apresentação e nunca é usado como chave estrangeira.
- O `display_id` é formado por `prefixo_entidade + id com no mínimo 5 algarismos`, exibido com o nome da entidade: `EMP-100104`, `OS-200104`, `FOR-300104`, `CLI-400104`, `FUN-500104`, `ITE-600104`. O sufixo é o ID técnico preenchido à esquerda com zeros; o ID técnico `104` da OS, por exemplo, resulta em `OS-200104`.
- A API aceita e devolve o ID técnico em `id` e o identificador formatado em `display_id`. Não se aceita `display_id` em lugar de `id` em chaves estrangeiras ou operações de escrita.
- `numero_os` é um número sequencial legível, independente do ID técnico, único por empresa (`UNIQUE(id_empresa, numero_os)`). A alocação bloqueia a linha da empresa com `SELECT ... FOR UPDATE`, incrementa `proximo_numero_os` e grava a OS na mesma transação.
- Toda consulta ou alteração de dados de negócio exige escopo `id_empresa` obtido do token autenticado; nunca se confia em `id_empresa` enviado pelo cliente HTTP.

### RN02–RN04 — Normalização e unicidade

- Antes de validar ou persistir telefone, CPF ou CNPJ, a API remove tudo que não for dígito. A forma normalizada é persistida em coluna própria e é a usada em consultas e restrições únicas.
- Telefone de cliente é obrigatório. Após remover pontuação, um prefixo internacional `55` é removido somente quando restarem 10 ou 11 dígitos. O valor final deve conter 10 ou 11 dígitos. A unicidade é por empresa e inclui clientes ativos e inativos.
- CNPJ de fornecedor é obrigatório, deve conter 14 dígitos e passar pela validação dos dígitos verificadores. A unicidade é por empresa e inclui fornecedores ativos e inativos.
- CPF de funcionário é obrigatório, deve conter 11 dígitos e passar pela validação dos dígitos verificadores. A unicidade é por empresa e inclui funcionários ativos e inativos.
- A remoção de pontuação, por si só, não valida o documento. Valores vazios, comprimentos incorretos, sequências repetidas e dígitos verificadores inválidos recebem `422 VALIDATION_ERROR`.
- Soft delete/inativação não libera telefone, CPF ou CNPJ para reutilização. Reativar um registro conserva sua chave normalizada. Um conflito de unicidade retorna `409 DUPLICATE_IDENTIFIER`.
- O CNPJ da empresa é normalizado e único globalmente, pois identifica a pessoa jurídica, não apenas um tenant.

### RN05 — Assinatura e autorização

- As rotas de negócio exigem, nesta ordem: autenticação válida, tenant correspondente e assinatura `ACTIVE`, com `inicia_em <= agora UTC` e `termina_em` nulo ou estritamente posterior a agora. Apenas essa condição permite acesso. `PAST_DUE`, `CANCELED` e `EXPIRED` bloqueiam imediatamente; grace period é **zero dias**. Uma assinatura `ACTIVE` que atinge `termina_em` deixa de autorizar imediatamente e deve ser marcada `EXPIRED`. A confirmação de pagamento só libera o acesso depois de o backend registrar `ACTIVE`.
- A checagem de assinatura é ignorada somente para: `GET /api/health`; `POST /api/auth/login`; `POST /api/auth/register-company`; `POST /api/auth/logout` (continua exigindo autenticação); `GET /api/checkout`; `POST /api/payments` (autenticado); `POST /api/payments/webhook` (assinatura do provedor obrigatória); `GET` e `POST /api/support` (autenticado). Rotas de webhook devem validar assinatura e idempotência próprias.
- A aplicação redireciona sessões autenticadas sem plano ativo para a tela `/checkout`. A API retorna `403 SUBSCRIPTION_REQUIRED` com `status_assinatura` e `checkout_url`; não retorna dados da funcionalidade bloqueada.
- Ausência de assinatura equivale a acesso bloqueado. Usuários sem autenticação recebem `401`, não o redirecionamento de assinatura.
- `login` é único globalmente e não diferencia maiúsculas/minúsculas; o banco guarda sua forma normalizada em minúsculas. A senha nunca é normalizada.

### RN06–RN08 e RN11 — Estoque, reservas e suprimentos

- Cada item de estoque pertence a uma empresa e deve referenciar um fornecedor cadastrado da mesma empresa. Fornecedor inativo não pode ser associado a novo item; a inativação não remove vínculos históricos.
- Peças vinculadas à OS (plano Avançado, módulo de estoque): na edição da OS, adicionar/remover peças com quantidade e preço unitário (padrão: preço de venda da peça, editável; vincular de novo a mesma peça soma quantidade na mesma linha). O total é transparente — mão de obra + peças − desconto = valor líquido — e recalculado no servidor a partir dos itens gravados; OS antiga sem peças mantém os valores, com mão de obra igual ao total anterior. No Básico a seção de peças aparece travada com caminho de upgrade; vínculos/reservas existentes antes de um downgrade são honrados até concluir/cancelar (transição, liberação, redução de quantidade, remoção e baixa funcionam), sem apagar dados — só vínculo novo e aumento de quantidade exigem a feature de estoque.
- `saldo_fisico` é a quantidade real em prateleira. Só entradas, saídas/ajustes manuais registrados e a conclusão da OS (baixa das peças vinculadas) o alteram; reservar não baixa o físico. Saída/ajuste manual não consome saldo reservado: o saldo físico resultante nunca fica abaixo do reservado.
- `saldo_reservado` é a soma das reservas ativas de OS em `Em Atendimento`. `saldo_disponivel = saldo_fisico - saldo_reservado`; nunca pode ser negativo. `saldo_disponivel` é calculado pelo banco, não enviado pelo cliente.
- Ao entrar em `Em Atendimento`, o sistema reserva atomicamente todas as peças da OS, sem reserva parcial. Se qualquer item não tiver saldo disponível suficiente, nenhuma reserva é criada e o status não muda; a operação responde erro claro indicando a peça e o saldo disponível (`409 INSUFFICIENT_STOCK`). O usuário pode colocar a OS em `Aguardando Peças`. Vincular uma peça ou aumentar sua quantidade durante o atendimento reserva apenas o delta, com a mesma validação. Reservas são liberadas ao sair de `Em Atendimento` para `Aguardando Peças` ou `Cancelada`, ao remover a peça da OS ou ao excluir a OS.
- Ao retornar de `Aguardando Peças` para `Em Atendimento`, a reserva integral é refeita; não há reserva parcial. Uma falha deixa a OS em `Aguardando Peças`.
- A emissão/visualização de pré-fechamento valida saldo, reservas e integridade dos itens, sem baixar estoque. Concluir a OS consome a reserva em uma única transação: baixa definitiva de `saldo_fisico` (e do reservado), reserva marcada como baixada e movimentação de saída vinculada à OS (`id_os`), rastreável no histórico da peça. A baixa é condicional à reserva ativa, sem dupla baixa; não é permitido finalizar duas vezes.
- A reserva e a baixa bloqueiam as linhas de estoque com `SELECT ... FOR UPDATE`, sempre em ordem crescente de `id_peca`, dentro de transação PostgreSQL. A aplicação atualiza item, reserva, movimentação, status e histórico na mesma transação; qualquer falha faz rollback. (A trilha de auditoria completa/imutável continua expansão futura — ver RN15.) O isolamento mínimo é `READ COMMITTED`. Operações de entrada e inventário usam o mesmo bloqueio.
- O alerta normal é aberto quando `saldo_disponivel` cruza de `> estoque_minimo` para `<= estoque_minimo`, quando um item é criado já no limiar/abaixo dele ou quando uma alteração do mínimo coloca o saldo no limiar/abaixo. Há no máximo um alerta aberto por item por episódio abaixo do limiar; novas movimentações no mesmo episódio não duplicam alertas. O alerta é resolvido quando o saldo volta a `> estoque_minimo`. Uma nova queda inicia novo episódio.
- **Expansão futura (ainda não implementada):** se uma reserva de OS em `Em Atendimento` fizer o saldo disponível ficar **estritamente abaixo** do mínimo, além do alerta, será criada uma minuta de Pedido de Compra. Há no máximo uma minuta por alerta/episódio. A minuta fica em `DRAFT`, não é enviada ao fornecedor, contém fornecedor associado ao item, item, saldo físico, reservado, disponível, mínimo, quantidade sugerida `MAX(estoque_minimo - saldo_disponivel, 1)`, OS de origem e data/hora. Ela só pode ser convertida/enviada por ação explícita de usuário autorizado. Se o alerta foi aberto exatamente no mínimo, a minuta é criada na primeira reserva que levar o saldo abaixo dele.
- Alertas e movimentos são persistidos; falha ao persistir qualquer efeito relacionado à reserva causa rollback da reserva. A minuta automática acima é alvo futuro: hoje o alerta de estoque mínimo gera notificação interna, sem minuta.

### RN09 — Garantia automática

- Cada empresa configura `prazo_garantia_dias` entre 30 e 90, inclusive; o padrão é 90. Valor fora do intervalo é rejeitado no banco e na API.
- A garantia automática vale nos planos Básico e Avançado. Ao abrir uma OS, o sistema procura a OS anterior mais recente do mesmo cliente e do mesmo `equipamento_identificador` normalizado, dentro da mesma empresa, com status `Concluída` e término de garantia registrado (`data_fim_garantia`) ainda vigente na data de abertura. O marco é o término de garantia registrado na conclusão da OS de origem, não a abertura ou aprovação.
- `equipamento_identificador` representa número de série, IMEI ou placa, conforme o tipo de equipamento. É normalizado removendo espaços e pontuação e convertendo para maiúsculas. Sem identificador válido (ausente, curto demais ou placeholder como "sem série"), não há classificação automática.
- Se houver correspondência, a nova OS é classificada como retorno em garantia: recebe `garantia = true` e referência `os_garantia_origem_id`, a mão de obra é zerada automaticamente (não é um desconto de 100%) e as peças continuam cobradas normalmente, salvo desconto independente autorizado. A tela exibe selo/banner de garantia com a OS de origem. Edições posteriores mantêm a mão de obra zerada enquanto a classificação estiver ativa.
- A abertura gera notificação interna ao gerente (`GERENTE`/`MASTER`). Ao concluir uma OS, o sistema registra o término da garantia pelo prazo configurado nas Configurações; OS de garantia preserva o término original da OS de origem, sem reiniciar o prazo. O gerente (`GERENTE`/`MASTER`) pode remover ou marcar a classificação manualmente, com motivo obrigatório registrado no histórico/comentários da OS; o técnico (`TECNICO`) não altera a classificação.
- Se existirem várias OS elegíveis, usa-se a concluída mais recentemente; empate é resolvido pelo maior `id_os`.

### RN10 — Ciclo de vida da OS

- A máquina e suas únicas transições permitidas estão na seção 3. Qualquer salto não listado retorna `409 INVALID_STATUS_TRANSITION`; a API nunca aceita atualização direta de `status` pelo endpoint genérico de edição.
- `Concluída` e `Cancelada` são estados terminais. OS concluída não pode ser reaberta nem cancelada; OS cancelada não pode ser reaberta.
- Cancelar exige perfil `GERENTE` ou `MASTER` e motivo não vazio. A transição libera reservas ativas e não baixa estoque.
- Aprovada é o estado após aprovação do orçamento. A aprovação não inicia atendimento automaticamente: a passagem para `Em Atendimento` é explícita e sujeita à reserva integral das peças.

### RN12 — Descontos

- O desconto é percentual, aplicado uma única vez na emissão da OS/orçamento sobre o subtotal bruto de serviços mais peças, antes de impostos (impostos não são calculados neste fluxo). `valor_desconto = ROUND(subtotal * percentual / 100, 2)`; `valor_liquido = subtotal - valor_desconto`.
- `MASTER` pode aplicar de 0% a 100%; `GERENTE`, de 0% a 25%, inclusive; `TECNICO` tem limite de 0%. Valores negativos ou acima da alçada retornam `403 DISCOUNT_LIMIT_EXCEEDED`.
- O backend recalcula totais usando preços e quantidades armazenados; valores totais enviados pelo cliente são ignorados. Após emissão, alterações em itens ou desconto exigem reemissão autorizada e geram auditoria do valor anterior e novo. OS de garantia mantêm mão de obra a zero antes de calcular o desconto.

### RN13 — Fila e histórico

- A fila permite filtro por intervalo de datas e atalhos `diário`, `semanal`, `mensal` e `anual`, usando o fuso horário configurado para a empresa. Os intervalos são inclusivos no início e exclusivos no fim.
- Comentários têm autor, instante, texto não vazio e vínculo à OS. Edição ou exclusão de comentário não é permitida; correção deve ser feita por novo comentário, preservando o histórico. (Na trilha de auditoria futura, criar comentário também gerará evento `CREATE`.)

### RN14 — Exclusão de OS

- Exclusão lógica de OS só pode ser iniciada por perfil `GERENTE` ou `MASTER`, com confirmação explícita (`confirm=true`) e motivo não vazio; excluir libera qualquer reserva ativa das peças vinculadas. Sem qualquer condição, responde `403` ou `422`, conforme autorização ou validação.
- OS concluída não pode ser excluída. A exclusão libera as reservas ativas na mesma transação, sem baixar estoque. Exclusão lógica preserva OS, itens, movimentos e histórico; não apaga registros físicos nem desfaz estoque consumido.
- A rota `DELETE /api/os/:id` exige confirmação e motivo. Para o perfil `TECNICO`, a API responde `403 FORBIDDEN`.

### RN15 — Auditoria inviolável (expansão futura)

> **Ainda não implementada.** Hoje o rastreio vigente é o histórico de status/comentários da OS e as movimentações de estoque. O texto abaixo é a especificação-alvo da trilha completa/imutável.

- Toda criação, alteração e exclusão lógica de OS, status, valores, itens, reservas e movimentos gera um registro append-only na mesma transação da alteração. O registro contém entidade, ID técnico da entidade, ação, usuário (ou `NULL` para processo de sistema), timestamp UTC com microssegundos e `changes` JSON no formato `{ "campo": { "old_value": ..., "new_value": ... } }`. Em `CREATE`, `old_value` é `null`; em `DELETE`, `new_value` é `null`.
- Alterações sem mudança efetiva não geram evento. Falha ao inserir auditoria aborta a operação de negócio.
- Não existem endpoints `PUT`, `PATCH` ou `DELETE` para registros de auditoria. A consulta é somente leitura e respeita o tenant.
- O usuário da aplicação no PostgreSQL possui apenas `SELECT` e `INSERT` em `audit_logs`. Triggers `BEFORE UPDATE` e `BEFORE DELETE` também recusam tais operações com erro SQL. Administradores da aplicação não podem alterar ou apagar logs. A conta DBA de infraestrutura não é usada pela aplicação.

### RN16 — Orçamento e OS

- Emitir orçamento coloca a OS em `Em Orçamento` e grava a versão e os valores emitidos. Aprovar orçamento muda seu estado para `APPROVED` e a OS para `Aprovada`; recusar exige motivo, marca o orçamento `REJECTED` e a OS `Cancelada`, sem cobrança ou baixa de estoque.
- A aprovação não significa início de atendimento. Atendimento começa apenas com a transição autorizada para `Em Atendimento` e reserva integral das peças.

## 2. Requisitos Não Funcionais Técnicos (RNFs)

### RNF01 — Arquitetura

- O backend separa rotas/controladores HTTP, serviços de aplicação/regras de negócio, repositórios de persistência e modelos de dados; a UI React é a camada de apresentação. Regra de autorização, cálculo financeiro, transição e estoque é aplicada no backend, nunca exclusivamente na UI.
- Critério de aceite: teste de integração demonstra que chamadas diretas à API não contornam regras aplicadas pela interface.

### RNF02 — Disponibilidade

- Disponibilidade mensal mínima: `99,9%`, medida por mês civil, por sondas externas a cada minuto no endpoint de saúde que valida processo e conectividade com o banco.
- Fórmula: `(minutos do mês - minutos de indisponibilidade não planejada) / minutos do mês * 100`. Manutenções planejadas só são excluídas se anunciadas com pelo menos 24 horas de antecedência e registradas.
- Critério de aceite: relatório mensal >= 99,9%; `/api/health` retorna HTTP `200` e `database: "connected"` quando API e banco estão prontos, e HTTP `503` quando a API não pode atender.
- Banco indisponível na subida do processo (ex.: Supabase pausado por inatividade) não condena o servidor: a inicialização é tentada de novo a cada requisição até o banco voltar, sem precisar reiniciar o processo; enquanto indisponível, as rotas que dependem do banco (inclusive login) respondem HTTP `503` com código `DB_UNAVAILABLE` e mensagem honesta, nunca erro interno genérico nem erro de credencial.

### RNF03 — Tema escuro

- O tema escuro cobre todas as telas, modais, tabelas, formulários e estados de erro/carregamento. Preferência é persistida por usuário/dispositivo e não reduz contraste abaixo de WCAG 2.1 AA para texto.
- Critério de aceite: teste visual das telas principais em tema claro e escuro, sem texto ou controles ilegíveis.

### RNF04 — ViaCEP

- A UI consulta `GET https://viacep.com.br/ws/{cep}/json/` para CEP com oito dígitos, com timeout total de 3.000 ms. Resposta de CEP inexistente, timeout, erro HTTP ou indisponibilidade mantém os campos de endereço editáveis para preenchimento manual, apresenta aviso não bloqueante e não apaga valores já digitados.
- Critério de aceite: em qualquer falha externa, a tela continua utilizável e o formulário pode ser salvo com endereço manual válido.

### RNF05 — Logo em orçamento

- O PDF incorpora o logo da empresa no momento da emissão, preservando a cópia do documento emitido. Logo ausente ou indisponível gera o PDF somente com os dados da empresa, sem imagem quebrada; a geração do PDF não falha por esse motivo.
- Critério de aceite: PDF válido, com logo da empresa quando configurado e fallback padrão quando não configurado.

### RNF06 — Autenticação

- Todas as rotas privadas validam token, usuário ativo e tenant antes de acessar dados. Senhas são armazenadas com hash Argon2id ou bcrypt com fator de custo vigente; tokens têm expiração e segredos fora do repositório.
- Critério de aceite: requisições sem token recebem `401`, com token inválido/expirado recebem `401`, e tenant divergente não acessa nem altera dados.

### RNF07 — Notificação de login

- E-mail é gerado apenas depois de autenticação bem-sucedida (`HTTP 200`). Tentativas malsucedidas (`HTTP 401`) não enviam e-mail.
- A notificação é enfileirada de modo assíncrono em outbox persistente na mesma transação de autenticação. Falha do gateway não bloqueia o login: registra `WARN` com correlation ID e agenda até cinco tentativas, com backoff de `1, 5, 15, 60` minutos entre tentativas. Após esgotar tentativas, a mensagem fica em estado `FAILED` para análise operacional; a falha não é silenciosa.
- Critério de aceite: login permanece bem-sucedido quando o gateway está indisponível; a mensagem persiste, tentativas e falha final ficam consultáveis em logs/métricas, sem registrar senha ou token.

## 3. Diagrama/Tabela de Máquina de Estados da OS

Estados persistidos (API e banco): `Aberta`, `Em Orçamento`, `Aprovada`, `Em Atendimento`, `Aguardando Peças`, `Concluída`, `Cancelada`.

```text
Aberta -> Em Orçamento -> Aprovada -> Em Atendimento -> Concluída
   |            |             |             |
   +----------> Cancelada <----+             +-> Aguardando Peças
                                               ^         |
                                               +---------+
```

| Estado atual | Próximo estado permitido | Condições |
|---|---|---|
| Aberta | Em Orçamento | Orçamento completo emitido e valores recalculados |
| Aberta | Cancelada | GERENTE/MASTER; motivo obrigatório |
| Em Orçamento | Aprovada | Orçamento pendente aprovado por usuário autorizado |
| Em Orçamento | Cancelada | Orçamento recusado com motivo ou cancelamento autorizado |
| Aprovada | Em Atendimento | Reserva de todas as peças concluída atomicamente |
| Aprovada | Aguardando Peças | Usuário autorizado registra falta de peça e motivo |
| Aprovada | Cancelada | GERENTE/MASTER; motivo obrigatório |
| Em Atendimento | Aguardando Peças | Libera reservas ativas; motivo obrigatório |
| Em Atendimento | Concluída | Fechamento final validado; consome a reserva com baixa definitiva e movimentação vinculada à OS na mesma transação; registra o término da garantia (preservado na OS de garantia) |
| Em Atendimento | Cancelada | GERENTE/MASTER; libera reservas; motivo obrigatório |
| Aguardando Peças | Em Atendimento | Todas as peças reservadas integralmente |
| Aguardando Peças | Cancelada | GERENTE/MASTER; motivo obrigatório |
| Concluída | — | Terminal; nenhuma transição permitida |
| Cancelada | — | Terminal; nenhuma transição permitida |

Saltos como `Aberta -> Concluída`, `Em Orçamento -> Em Atendimento` e `Aprovada -> Concluída` são sempre proibidos. A coluna `status` só é alterada pelo serviço de transição após validar estado, papel, precondições e efeitos de estoque. Toda transição grava histórico de status (autor e data); a trilha de auditoria completa/imutável é expansão futura (RN15).

## 4. Modelagem da Tabela de Auditoria e Estoque

### Auditoria

`audit_logs` é o alvo da trilha de auditoria completa/imutável (**expansão futura**, RN15): append-only, com chave técnica, nome e ID da entidade, ação `CREATE|UPDATE|DELETE`, usuário ator, instante UTC e JSON `changes`, triggers rejeitando `UPDATE`/`DELETE` e sem endpoint de mutação. Hoje o rastreio vigente é o histórico de status e comentários da OS (autor e data) e as movimentações de estoque, incluindo a saída vinculada à OS na conclusão.

### Estoque

- `itens_estoque.saldo_fisico`: quantidade física contada.
- `itens_estoque.saldo_reservado`: total ativo reservado para itens de OS em `Em Atendimento`, mantido dentro da mesma transação que altera reservas.
- `itens_estoque.saldo_disponivel`: coluna gerada `saldo_fisico - saldo_reservado`.
- `reservas_estoque`: uma reserva por linha de peça da OS, com quantidade e estado `ATIVA|LIBERADA|BAIXADA` (check da migration 006; o sistema funciona sem ela). Reserva ativa só existe com a OS em `Em Atendimento`.
- `movimentacoes_estoque`: trilha de entrada, saída e ajuste manuais e da baixa automática na conclusão (tipo `saida` com `id_os`); inclui usuário, OS, quantidade anterior, delta e quantidade posterior.
- Nesses registros, quantidade anterior/delta/posterior descrevem `saldo_fisico`, e anterior + delta = posterior. Reserva e liberação não geram movimentação: alteram `saldo_reservado` (e, por consequência, o disponível calculado) e o estado da reserva.
- `alertas_estoque`: episódio de limiar de estoque mínimo com notificação interna. `minutas_compra`: alvo da minuta automática de pedido de compra (**expansão futura**), idempotente por alerta.
- Todos os comandos de reserva/baixa bloqueiam linhas de estoque, validam `saldo_disponivel`, atualizam saldos e registram movimentos/histórico atomicamente. As colunas-cache `ordens_servico.valor_mao_de_obra`/`valor_pecas` (migration 006) são sincronizadas pelo backend quando existem; a fonte da verdade é `subtotal` + `itens_os`, e o sistema funciona sem a 006.

## 5. Banco de dados: Supabase PostgreSQL

O backend utiliza PostgreSQL remoto do Supabase por conexão direta, com a connection string `DATABASE_URL` e TLS controlado por `DB_SSL`. O pool de conexões é mantido exclusivamente no servidor. O login consulta `public.usuarios` nesse banco remoto e valida `senha_hash` com bcrypt; não usa Supabase Auth nem um banco local. Nunca exponha `DATABASE_URL` no frontend ou no repositório.

Para uma instalação nova e vazia, execute [schema.sql](./backend/src/db/schema.sql) uma única vez no SQL Editor do Supabase. Esse schema PostgreSQL já cria todas as tabelas, campos, índices, chaves estrangeiras, triggers e registros das migrações históricas. Não o execute sobre uma base com tabelas/dados. O backend valida conectividade e compatibilidade do schema na inicialização, mas não cria nem altera tabelas automaticamente.

As migrações futuras ficam em `backend/src/db/migrations` e são executadas pelo comando `npm run execute_migration` na pasta `backend`. O executor usa transação, advisory lock e checksum em `schema_migrations`; as definições devem usar sintaxe PostgreSQL. O seed de demonstração pode ser aplicado com `npm run seed` após a criação do schema.

### Restrições de banco e obrigações transacionais

- A API valida dígitos verificadores de CPF/CNPJ; o banco aplica unicidade, tamanho e integridade referencial como última barreira. Erros de chave única são convertidos em `409 DUPLICATE_IDENTIFIER`, não em erro genérico.
- Atualizações de `saldo_fisico` e `saldo_reservado` só são feitas por serviço transacional. Não se concede acesso SQL de escrita direta a esses campos para usuários finais.
- `audit_logs` exige `INSERT`/`SELECT` para a aplicação; conceder `UPDATE`/`DELETE` é proibido. Os triggers devem existir em produção e ser verificados no health/deploy check.
- Índices e FKs com `id_empresa` impedem associação entre registros de tenants diferentes. Exclusões em entidades referenciadas são restringidas; a operação normal é inativação.

## Contratos de API

Todas as rotas usam prefixo `/api`. Rotas privadas exigem o cabeçalho `Authorization` no esquema Bearer com token JWT válido e obtêm `id_empresa` e `id_usuario` do token. JSON é UTF-8. Datas são ISO 8601 UTC. Escritas que criam ou atualizam dados validam tenant, perfil e assinatura no backend. Respostas de entidades incluem `id` técnico e `display_id`; por exemplo, `{ "id": 104, "display_id": "OS-200104" }`. `login_normalizado` é produzido pela API após `trim` e conversão para minúsculas.

### Envelope de erro

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Estoque disponível insuficiente.",
    "details": { "id_peca": 104, "saldo_disponivel": 1, "solicitado": 2 },
    "request_id": "uuid"
  }
}
```

`400` JSON malformado; `401` autenticação; `403` perfil ou assinatura; `404` recurso inexistente no tenant; `409` conflito de unicidade/estado/estoque; `422` validação de campo; `429` limite de requisições; `500` falha inesperada sem detalhes internos. Toda resposta de erro inclui `request_id`; não expõe SQL, token, senha ou stack trace.

| Método e endpoint | Acesso | Contrato e efeitos |
|---|---|---|
| `GET /api/health` | Público, bypass | `200 { "status":"ok", "database":"connected" }`; `503` se dependência essencial indisponível |
| `POST /api/auth/login` | Público, bypass | Body `{ "login":"...", "senha":"..." }`; valida login ou e-mail e senha contra `usuarios.login_normalizado`, `usuarios.email` e `usuarios.senha_hash`; retorna o JWT interno ou `401` em credenciais inválidas |
| `POST /api/auth/register-company` | Público, bypass | Cria empresa, usuário GERENTE e assinatura inicial em transação; valida CNPJ, login e política de assinatura |
| `POST /api/auth/logout` | Autenticado, bypass | Invalida sessão/refresh token; retorna `204` |
| `GET /api/checkout` | Autenticado, bypass | Retorna opções e estado da assinatura; não retorna dados de negócio |
| `POST /api/payments` | Autenticado, bypass | Cria intenção de pagamento; corpo e idempotência definidos pelo provedor configurado |
| `POST /api/payments/webhook` | Público com assinatura de provedor | Atualiza assinatura de forma idempotente; só `ACTIVE` libera acesso |
| `GET, POST /api/support` | Autenticado, bypass | Consulta/cria solicitação de suporte sem liberar acesso às demais funções |
| `POST /api/clientes` | GERENTE, MASTER, TECNICO | Cria cliente; telefone normalizado; duplicidade `409` |
| `PUT /api/clientes/:id` | GERENTE, MASTER, TECNICO | Atualiza cliente dentro do tenant; valida novamente unicidade normalizada |
| `DELETE /api/clientes/:id` | GERENTE, MASTER | Inativa cliente; não apaga nem libera telefone |
| `POST /api/fornecedores` | GERENTE, MASTER, TECNICO | Cria fornecedor; exige CNPJ válido normalizado e único na empresa |
| `PUT /api/fornecedores/:id` | GERENTE, MASTER, TECNICO | Atualiza fornecedor no tenant; conflitos de CNPJ retornam `409` |
| `POST /api/funcionarios` | GERENTE, MASTER | Cria funcionário; exige CPF válido normalizado e único na empresa |
| `PUT /api/funcionarios/:id` | GERENTE, MASTER | Atualiza funcionário no tenant; conflitos de CPF retornam `409` |
| `POST /api/pecas` | GERENTE, MASTER, TECNICO (feature `estoque`) | Cria item com fornecedor ativo do mesmo tenant; saldo e mínimo não podem ser negativos |
| `PUT /api/pecas/:id` | GERENTE, MASTER, TECNICO (feature `estoque`) | Atualiza dados/mínimo (saldo só por movimentação); fornecedor deve pertencer ao tenant |
| `POST /api/pecas/:id/movimentacao` | GERENTE, MASTER, TECNICO (feature `estoque`) | Body `{ tipo: entrada|saida|ajuste, quantidade, motivo }`; bloqueia a linha e registra a movimentação em transação; saída/ajuste manual não consome saldo reservado (físico resultante nunca abaixo do reservado) |
| `POST /api/os` | GERENTE, MASTER, TECNICO | Abre OS, aloca `numero_os` por tenant e avalia a garantia automática (dois planos): mesmo cliente + identificador normalizado dentro do término registrado classifica retorno em garantia, vincula `os_garantia_origem_id`, zera a mão de obra e notifica o gerente |
| `GET /api/os/garantia/verificar?id_cliente=&numero_serie=` | GERENTE, MASTER, TECNICO | Prévia da classificação para a tela de criação: `{ em_garantia, origem }` (dois planos) |
| `GET /api/os` | GERENTE, MASTER, TECNICO | Lista somente OS do tenant; aceita `inicio`, `fim`, `periodo` (`diario`, `semanal`, `mensal`, `anual`) e `status`; intervalo início inclusivo/fim exclusivo |
| `POST /api/os/:id/orcamentos` | GERENTE, MASTER, TECNICO | Body contém itens e `desconto_percentual`; emite nova versão de orçamento, recalcula valores/alçada e muda OS `Aberta -> Em Orçamento` |
| `POST /api/orcamentos/:id/aprovar` | GERENTE, MASTER, TECNICO autorizado | Body vazio; orçamento `APPROVED`; OS `Em Orçamento -> Aprovada` |
| `POST /api/orcamentos/:id/recusar` | GERENTE, MASTER, TECNICO autorizado | Body `{ "motivo":"..." }`; orçamento `REJECTED`; OS `Cancelada`, sem cobrança |
| `PUT /api/os/:id` (status) | GERENTE, MASTER, TECNICO conforme transição | Executa a matriz de estados; entrar em `Em Atendimento` reserva todas as peças atomicamente (insuficiência bloqueia com erro indicando peça/disponível, sem alteração parcial), sair para `Aguardando Peças`/`Cancelada` libera, concluir consome a reserva com baixa definitiva e movimentação vinculada à OS e registra o término da garantia (preservado na OS de garantia) |
| `GET /api/os/:id/itens` | GERENTE, MASTER, TECNICO | Lista peças vinculadas e totais (mão de obra + peças − desconto = líquido); leitura liberada nos dois planos |
| `POST /api/os/:id/itens` | GERENTE, MASTER, TECNICO (feature `estoque`) | Vincula peça `{ id_peca, quantidade, valor_unitario? }` (padrão: preço de venda); em `Em Atendimento`, reserva o delta atomicamente; recalcula os totais no servidor |
| `PUT /api/os/:id/itens/:itemId` | GERENTE, MASTER, TECNICO | Altera quantidade/preço do vínculo; aumento em `Em Atendimento` reserva o delta e exige feature `estoque` (downgrade: redução/preço honrados no Básico) |
| `DELETE /api/os/:id/itens/:itemId` | GERENTE, MASTER, TECNICO | Remove o vínculo e libera a reserva ativa da peça; recalcula os totais |
| `POST /api/os/:id/garantia` | GERENTE, MASTER | Body `{ acao: remover|marcar, motivo, os_garantia_origem_id? }`; motivo obrigatório registrado; técnico não altera a classificação |
| `POST /api/os/:id/comentarios` | GERENTE, MASTER, TECNICO | Cria comentário não vazio e imutável; autor é obtido do token |
| Conclusão da OS | GERENTE, MASTER, TECNICO conforme transição | Não há endpoint de fechamento separado: concluir é a transição `Em Atendimento -> Concluída` via `PUT /api/os/:id`, que consome a reserva, baixa o estoque com movimentação vinculada à OS e registra o término da garantia na mesma transação; repetir a conclusão é recusado (estado terminal) |
| `DELETE /api/os/:id?confirm=true` | GERENTE, MASTER | Exige confirmação explícita; exclusão lógica que libera as reservas ativas, sem baixar estoque |
| `GET /api/os/:id/auditoria` | GERENTE, MASTER | **Expansão futura** (trilha de auditoria completa/imutável, RN15); hoje valem histórico de status e comentários |
| `GET /api/pecas/:id/movimentacoes` | GERENTE, MASTER, TECNICO (feature `estoque`) | Histórico somente leitura, incluindo a baixa vinculada à OS (`id_os`) |
| `GET /api/estoque/alertas` | GERENTE, MASTER | Alvo do alerta de estoque mínimo (hoje: notificação interna ao atingir o mínimo) |
| `GET /api/suprimentos/minutas/:id` | GERENTE, MASTER | **Expansão futura** (minuta automática de pedido de compra); quando existir, retornará minuta `DRAFT`, sem enviar pedido ao fornecedor |

Transições de status (incluindo a conclusão) usam transações PostgreSQL: requisição repetida não pode duplicar baixa, movimentação, reserva, orçamento ou evento de notificação — a baixa é condicional à reserva ainda ativa e `Concluída`/`Cancelada` são terminais. Quando aplicável, o cliente envia `Idempotency-Key`; o backend persiste a chave e o resultado por tenant. Os perfis vigentes são apenas `MASTER`, `GERENTE` e `TECNICO` (rótulos legados nas rotas são mapeados para eles); não há perfil de estoquista/atendente/supervisor/financeiro.

## Execução e estado de implementação

O projeto usa Node.js 20.19+ ou 22.12+, Express, React/Vite e PostgreSQL no Supabase. O backend local inicia na porta `4000`, o frontend na `3000`; `npm test` executa os testes do backend. Configure `backend/.env` com `DATABASE_URL`, `DB_SSL=true` e `JWT_SECRET` com pelo menos 32 caracteres. A connection string e os demais segredos pertencem somente ao ambiente do backend.

Para iniciar uma base vazia, execute [schema.sql](./backend/src/db/schema.sql) no SQL Editor do Supabase. Depois, na pasta `backend`, execute `npm run dev`. Para novas alterações estruturais, crie uma migração PostgreSQL e execute `npm run execute_migration`. [database.js](./backend/src/db/database.js) valida a conexão, as tabelas e as colunas requeridas ao iniciar; não executa DDL automaticamente.
