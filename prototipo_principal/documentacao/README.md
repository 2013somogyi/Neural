# Documentação do Neural

Esta pasta guarda a documentação do Trabalho de Conclusão de Curso (TCC)
do Neural, versionada junto ao código para ser atualizada sempre que o
sistema mudar.

## Arquivos

- `Documentacao_TCC.docx.b64` — o documento oficial do TCC (`.docx`)
  versionado em base64, porque o conector do GitHub usado para publicar
  este projeto só envia arquivos de texto UTF-8 (mesmo padrão dos ícones
  em `frontend/public/img-src/*.b64`).
- `Documentacao_TCC.md` — espelho do documento em Markdown, para leitura
  e comparação de alterações (diff) no git. As imagens dos gráficos da
  pesquisa de campo ficam em `imagens/` (também em `.b64`).
- `gerar-documento.mjs` — converte entre binário e base64.

## Como usar

Gerar o `.docx` (e as imagens) a partir do que está no git:

```bash
node gerar-documento.mjs
```

Depois de editar o `Documentacao_TCC.docx` no Word, atualizar o que vai
para o git:

```bash
node gerar-documento.mjs --encode
```

E atualizar o espelho `Documentacao_TCC.md` com o mesmo conteúdo.

## Regra de manutenção

**Documento e sistema têm que ficar coerentes um com o outro.** Toda
alteração relevante no sistema (funcionalidade, plano, preço, tecnologia,
hospedagem, regra de negócio) atualiza esta documentação — e o
`../SISTEMA.md` — no mesmo commit. O que ainda não existe no sistema é
descrito como expansão futura, nunca como funcionalidade pronta; o que
existe no sistema e é relevante para o trabalho entra na documentação.
