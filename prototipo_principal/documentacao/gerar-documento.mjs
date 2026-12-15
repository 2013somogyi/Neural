// Converte a documentacao entre binario (.docx/.png) e texto (.b64).
//
// Por que .b64: o conector do GitHub usado para publicar este projeto so
// envia arquivos de texto UTF-8 (mesmo padrao dos icones em
// frontend/public/img-src/*.b64). Os binarios ficam versionados em base64
// e este script gera os arquivos de verdade localmente.
//
// Uso:
//   node gerar-documento.mjs            decodifica todos os .b64 desta pasta
//                                       (gera Documentacao_TCC.docx e imagens/*.png)
//   node gerar-documento.mjs --encode   codifica Documentacao_TCC.docx e
//                                       imagens/*.png de volta para .b64
//                                       (rode depois de editar o .docx no Word)
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = dirname(fileURLToPath(import.meta.url));
const encode = process.argv.includes('--encode');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

for (const path of walk(base)) {
  if (encode && /\.(docx|png|jpg|jpeg)$/i.test(path)) {
    writeFileSync(`${path}.b64`, readFileSync(path).toString('base64').replace(/(.{76})/g, '$1\n'));
    console.log('codificado:', path);
  }
  if (!encode && path.endsWith('.b64')) {
    const target = path.slice(0, -'.b64'.length);
    writeFileSync(target, Buffer.from(readFileSync(path, 'utf8'), 'base64'));
    console.log('gerado:', target);
  }
}
