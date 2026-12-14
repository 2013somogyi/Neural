// Cabeçalho padrão dos relatórios em PDF: logotipo da empresa emissora
// no topo, lado esquerdo, com as principais informações da empresa ao
// lado. O documento é da empresa — nenhuma marca do sistema aparece.
// Sem logotipo (ou logotipo inválido/inacessível), o PDF é gerado só
// com as informações, sem imagem quebrada nem espaço vazio estranho.

const MARGIN = 14; // mm, mesma margem do conteúdo/tabela
const LOGO_MAX_W = 36; // mm
const LOGO_MAX_H = 20; // mm
const LOGO_TIMEOUT_MS = 5000;

function clean(value) {
  if (value === null || value === undefined) return '';
  const text = String(value).trim();
  if (!text || text.toLowerCase() === 'null' || text.toLowerCase() === 'undefined') return '';
  return text;
}

function isUsableLogoSrc(src) {
  const v = clean(src);
  return v.startsWith('data:image/') || v.startsWith('blob:')
    || v.startsWith('http://') || v.startsWith('https://') || v.startsWith('/');
}

// Carrega o logotipo e normaliza para PNG via canvas (aceita PNG/JPG/
// WebP/SVG salvo como data URL, URL http(s) ou caminho). Qualquer falha
// (CORS, 404, timeout, formato estranho) resolve null — o relatório
// continua sem logo, nunca trava nem quebra.
export function loadCompanyLogo(logoUrl) {
  const src = clean(logoUrl);
  if (!isUsableLogoSrc(src) || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => done(null), LOGO_TIMEOUT_MS);
    if (/^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) return done(null);
        const scale = Math.min(1, 600 / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        done({ dataUrl: canvas.toDataURL('image/png'), width: w, height: h });
      } catch {
        done(null); // canvas "tainted" por CORS etc.
      }
    };
    img.onerror = () => done(null);
    img.src = src;
  });
}

function companyLines(empresa) {
  const nomeFantasia = clean(empresa?.nome);
  const razaoSocial = clean(empresa?.nome_juridico);
  const titulo = nomeFantasia || razaoSocial;
  const lines = [];
  if (razaoSocial && razaoSocial !== titulo) lines.push(razaoSocial);

  const contato = [
    (clean(empresa?.cnpj) || clean(empresa?.cnpj_normalizado)) && `CNPJ ${clean(empresa.cnpj) || clean(empresa.cnpj_normalizado)}`,
    clean(empresa?.telefone) || clean(empresa?.telefone_normalizado),
    clean(empresa?.email),
  ].filter(Boolean).join('  •  ');
  if (contato) lines.push(contato);

  const rua = [clean(empresa?.logradouro), clean(empresa?.numero)]
    .filter(Boolean).join(', ');
  const cidadeUf = [clean(empresa?.cidade), clean(empresa?.uf)]
    .filter(Boolean).join('/');
  const endereco = [
    rua,
    clean(empresa?.complemento),
    clean(empresa?.bairro),
    cidadeUf,
    clean(empresa?.cep) && `CEP ${clean(empresa.cep)}`,
  ].filter(Boolean).join(' - ');
  if (endereco) lines.push(endereco);

  return { titulo, lines };
}

// Desenha o cabeçalho na página atual e devolve o Y (mm) onde o
// conteúdo pode começar, já abaixo da linha divisória.
export function drawPdfHeader(doc, { empresa, logo, titulo, dataEmissao }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const right = pageWidth - MARGIN;
  const top = 12;

  let textX = MARGIN;
  let logoBottom = top;
  if (logo?.dataUrl) {
    const ratio = Math.min(LOGO_MAX_W / logo.width, LOGO_MAX_H / logo.height);
    const w = logo.width * ratio;
    const h = logo.height * ratio;
    try {
      doc.addImage(logo.dataUrl, 'PNG', MARGIN, top, w, h);
      textX = MARGIN + w + 5;
      logoBottom = top + h;
    } catch {
      textX = MARGIN;
    }
  }

  const { titulo: nomeEmpresa, lines } = companyLines(empresa);
  const textWidth = right - textX;
  let y = top + 4.5;

  if (nomeEmpresa) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 30, 30);
    doc.setFontSize(13);
    const wrapped = doc.splitTextToSize(nomeEmpresa, textWidth);
    doc.text(wrapped, textX, y);
    y += wrapped.length * 5.2;
  }

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(90, 90, 90);
  doc.setFontSize(9);
  lines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, textWidth);
    doc.text(wrapped, textX, y);
    y += wrapped.length * 4.2;
  });

  const headerBottom = Math.max(logoBottom, y - 1.5) + 3;
  doc.setDrawColor(255, 107, 0);
  doc.setLineWidth(0.6);
  doc.line(MARGIN, headerBottom, right, headerBottom);

  let contentY = headerBottom + 7;
  if (titulo) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 30, 30);
    doc.setFontSize(12.5);
    doc.text(doc.splitTextToSize(titulo, right - MARGIN - 45), MARGIN, contentY);
  }
  if (dataEmissao) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(90, 90, 90);
    doc.setFontSize(9);
    doc.text(`Emitido em ${dataEmissao}`, right, contentY, { align: 'right' });
  }
  contentY += 4;
  return contentY;
}

// Rodapé neutro com paginação, aplicado depois que todas as páginas
// existem (total de páginas conhecido).
export function drawPdfFooters(doc) {
  const total = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(140, 140, 140);
    doc.setFontSize(8);
    doc.text(`Página ${page} de ${total}`, pageWidth - MARGIN, pageHeight - 10, { align: 'right' });
  }
}

export const PDF_MARGIN = MARGIN;
