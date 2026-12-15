# Neural — front-end

Interface web do Neural (gestão para assistências técnicas), em React + Vite,
responsiva para celular e computador e instalável como aplicativo web (PWA).

- Desenvolvimento local: na raiz de `prototipo_principal`, rode
  `.\start-dev.ps1` (sobe back-end e front-end) ou, só o front-end,
  `npm install` e `npm run dev` nesta pasta.
- Produção: publicado na Railway a partir da branch `main` do repositório;
  a API fica no serviço de back-end da Railway, não sob o domínio do
  front-end.
- Planos: Básico (R$ 159,00/mês, até 100 OS/mês) e Avançado
  (R$ 259,00/mês, OS ilimitadas, Visão geral, estoque, relatórios
  avançados e importação/exportação), com equipe ilimitada nos dois.
  As permissões são verificadas no back-end; a tela apenas reflete.
- Pagamento: o checkout atual é uma simulação identificada na tela
  ("Simular pagamento"), sem contato com provedor de pagamento e sem
  cobrança real. A integração real deve confirmar o pagamento antes de
  ativar a assinatura.
- Documentação do projeto e do TCC: `../documentacao/` e `../SISTEMA.md`.
  Toda alteração relevante no sistema deve atualizar a documentação no
  mesmo commit.
