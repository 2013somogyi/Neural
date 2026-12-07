import React, { useRef, useState } from 'react';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

export function AddressFields({ value, onChange, prefix = 'endereco' }) {
  const [aviso, setAviso] = useState('');
  const controller = useRef(null);
  const setField = (field, next) => onChange({ ...value, [field]: next });

  const buscarCep = async () => {
    const cep = String(value.cep || '').replace(/\D/g, '');
    if (cep.length !== 8) return;
    controller.current?.abort();
    controller.current = new AbortController();
    setAviso('');
    try {
      const timeout = setTimeout(() => controller.current?.abort(), 3000);
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: controller.current.signal });
      clearTimeout(timeout);
      if (!response.ok) throw new Error('CEP indisponível');
      const data = await response.json();
      if (data.erro) {
        setAviso('CEP não encontrado. Preencha o endereço manualmente.');
        return;
      }
      onChange({
        ...value,
        cep,
        logradouro: data.logradouro || value.logradouro || '',
        bairro: data.bairro || value.bairro || '',
        cidade: data.localidade || value.cidade || '',
        uf: data.uf || value.uf || ''
      });
    } catch {
      setAviso('Não foi possível consultar o CEP. Preencha o endereço manualmente.');
    }
  };

  const cepMask = String(value.cep || '').replace(/\D/g, '').slice(0,8).replace(/(\d{5})(\d)/,'$1-$2');
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <label htmlFor={`${prefix}-cep`} className="block text-xs font-bold">
        CEP
        <input id={`${prefix}-cep`} inputMode="numeric" value={cepMask} onBlur={buscarCep}
          onChange={event => setField('cep', event.target.value.replace(/\D/g,'').slice(0,8))}
          className="input-dorfic mt-1 w-full" />
      </label>
      <label className="block text-xs font-bold">Logradouro
        <input value={value.logradouro || ''} onChange={event => setField('logradouro', event.target.value)} className="input-dorfic mt-1 w-full" />
      </label>
      <label className="block text-xs font-bold">Número
        <input value={value.numero || ''} onChange={event => setField('numero', event.target.value)} className="input-dorfic mt-1 w-full" />
      </label>
      <label className="block text-xs font-bold">Bairro
        <input value={value.bairro || ''} onChange={event => setField('bairro', event.target.value)} className="input-dorfic mt-1 w-full" />
      </label>
      <label className="block text-xs font-bold">Cidade
        <input value={value.cidade || ''} onChange={event => setField('cidade', event.target.value)} className="input-dorfic mt-1 w-full" />
      </label>
      <label className="block text-xs font-bold">UF
        <select value={value.uf || ''} onChange={event => setField('uf', event.target.value)} className="input-dorfic mt-1 w-full">
          <option value="">Selecione</option>
          {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
        </select>
      </label>
      <label className="block text-xs font-bold md:col-span-2">Complemento
        <input value={value.complemento || ''} onChange={event => setField('complemento', event.target.value)} className="input-dorfic mt-1 w-full" />
      </label>
      {aviso && <p role="status" className="text-xs text-amber-700 md:col-span-2">{aviso}</p>}
    </div>
  );
}
