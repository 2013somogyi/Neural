import React, { useEffect, useState } from 'react';

/**
 * EmpresaLogo — padrão único de exibição do logotipo da empresa.
 *
 * O mesmo logo aparece no preview do Perfil da empresa, no rodapé do
 * drawer/sidebar e em qualquer lugar futuro que mostre logo_url.
 * Regras do padrão:
 *  - Nunca distorce: object-contain, proporção sempre preservada
 *    (logo quadrado, largo ou alto cabe sem espremer).
 *  - Plaquinha neutra atrás do logo com respiro interno consistente,
 *    para o logo ficar legível no tema claro E no escuro: logo com
 *    texto escuro ganha plaquinha clara; logo claro/branco ganha
 *    plaquinha escura. A escolha é automática pela luminância média
 *    dos pixels opacos da imagem (canvas); se não der para analisar
 *    (ex.: imagem de outro domínio sem CORS), vale a plaquinha clara,
 *    que é o caso mais comum.
 *  - Tamanhos padronizados por contexto via `variant`:
 *    "preview" (Perfil da empresa, área proporcional) e
 *    "drawer" (rodapé do menu, compacto mas legível).
 *  - Sem logo (ou logo inválido/quebrado): placeholder intencional —
 *    "Sem logotipo" no preview, inicial da empresa no drawer —
 *    nunca ícone de imagem quebrada.
 */

export function isUsableLogoSrc(src) {
  if (typeof src !== 'string') return false;
  const v = src.trim();
  return v.startsWith('data:image/') || v.startsWith('blob:')
    || v.startsWith('http://') || v.startsWith('https://') || v.startsWith('/');
}

// Luminância média (0..1) dos pixels opacos; null se não der para ler.
// Imagem majoritariamente clara (ex.: logo branco transparente) pede
// plaquinha escura; o resto fica na clara.
function analisarLuminancia(src) {
  return new Promise(resolve => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const lado = 48;
        const canvas = document.createElement('canvas');
        canvas.width = lado;
        canvas.height = lado;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, lado, lado);
        const { data } = ctx.getImageData(0, 0, lado, lado);
        let soma = 0;
        let peso = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alfa = data[i + 3] / 255;
          if (alfa < 0.15) continue;
          const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          soma += lum * alfa;
          peso += alfa;
        }
        resolve(peso > 0 ? soma / peso : null);
      } catch {
        resolve(null); // canvas "tainted" (outro domínio sem CORS)
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function EmpresaLogo({
  src,
  nomeEmpresa = '',
  variant = 'drawer',
  className = '',
  onError,
}) {
  const utilizavel = isUsableLogoSrc(src);
  const [quebrado, setQuebrado] = useState(false);
  const [plaquinhaEscura, setPlaquinhaEscura] = useState(false);

  // Novo logo: limpa o estado de erro e reanalisa o contraste.
  useEffect(() => {
    setQuebrado(false);
    setPlaquinhaEscura(false);
    if (!utilizavel) return undefined;
    let vivo = true;
    analisarLuminancia(src.trim()).then(lum => {
      if (vivo && lum !== null && lum > 0.72) setPlaquinhaEscura(true);
    });
    return () => { vivo = false; };
  }, [src, utilizavel]);

  const mostrarImg = utilizavel && !quebrado;
  const classes = [
    'empresa-logo',
    `empresa-logo--${variant}`,
    mostrarImg && plaquinhaEscura ? 'empresa-logo--plaquinha-escura' : '',
    mostrarImg ? '' : 'empresa-logo--vazio',
    className,
  ].filter(Boolean).join(' ');

  if (!mostrarImg) {
    return (
      <span className={classes} aria-hidden="true">
        {variant === 'preview' ? (
          <span className="empresa-logo-placeholder">
            <i className="fa-solid fa-image" aria-hidden="true" />
            <span>Sem logotipo</span>
          </span>
        ) : (
          <span className="empresa-logo-inicial">
            {(nomeEmpresa || 'E').trim().slice(0, 1).toUpperCase() || 'E'}
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={classes}>
      <img
        src={src.trim()}
        alt={variant === 'preview' ? 'Logo da empresa' : ''}
        aria-hidden={variant === 'preview' ? undefined : 'true'}
        className="empresa-logo-img"
        draggable="false"
        onError={() => { setQuebrado(true); onError?.(); }}
      />
    </span>
  );
}
