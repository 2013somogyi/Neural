// Gera os icones do web app e a imagem de compartilhamento (Open Graph)
// a partir dos arquivos .b64 em public/img-src/.
//
// Os binarios ficam versionados em base64 porque o conector do GitHub
// usado para publicar este projeto so envia arquivos de texto UTF-8.
// Logo "N" laranja do N Neural, nos tamanhos padrao: favicon 32x32,
// apple-touch-icon 180x180, PWA 192x192 e 512x512, maskable 512x512
// e og-image 1200x630.
//
// No Railway este script roda antes do build (prebuild, gerando em
// public/img/ para o Vite copiar para dist/img/) e tambem antes de
// start/preview (prestart/preview), escrevendo tambem em dist/img/
// quando o dist ja existe. Assim os PNGs sao servidos em qualquer
// caminho de deploy, sem mudar o comando de start do servidor.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "public", "img-src");
const outDirs = [join(root, "public", "img")];
if (existsSync(join(root, "dist", "index.html"))) {
  outDirs.push(join(root, "dist", "img"));
}

for (const outDir of outDirs) mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(srcDir)) {
  if (!file.endsWith(".b64")) continue;
  const name = file.slice(0, -".b64".length);
  const data = Buffer.from(readFileSync(join(srcDir, file), "utf8").replace(/\s/g, ""), "base64");
  for (const outDir of outDirs) writeFileSync(join(outDir, name), data);
  console.log(`img/${name} (${data.length} bytes)`);
}
