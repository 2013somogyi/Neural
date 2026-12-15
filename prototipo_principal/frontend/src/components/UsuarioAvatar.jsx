import React, { useEffect, useState } from 'react';
import { isUsableLogoSrc } from './EmpresaLogo';

// Foto do usuário em círculo, sem distorcer (object-cover recorta o
// centro). Sem foto — ou foto quebrada — mostra as iniciais sobre o
// laranja da marca. Nunca aparece ícone de imagem quebrada.
export function iniciaisDoNome(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primeira + ultima).toUpperCase();
}

export default function UsuarioAvatar({ fotoUrl, nome, size = 'md', className = '' }) {
  const [erro, setErro] = useState(false);
  useEffect(() => { setErro(false); }, [fotoUrl]);
  const mostrarFoto = isUsableLogoSrc(fotoUrl) && !erro;
  return (
    <span
      className={`usuario-avatar usuario-avatar--${size} ${className}`}
      aria-hidden="true"
    >
      {mostrarFoto ? (
        <img src={fotoUrl} alt="" onError={() => setErro(true)} />
      ) : (
        <span className="usuario-avatar-iniciais">{iniciaisDoNome(nome)}</span>
      )}
    </span>
  );
}
