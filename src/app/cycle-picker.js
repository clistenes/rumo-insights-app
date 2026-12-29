'use client';

import {useMemo, useState} from 'react';
import {compactLimit, cycleOptions, matchingCycles, statuses} from './cycle-options.mjs';

const size = 40;

export default function CyclePicker({cycles, ...props}) {
  const options = useMemo(() => cycleOptions(cycles), [cycles]);
  return <Picker {...props} options={options} plural="ciclos" empty="Nenhum ciclo encontrado." placeholder="Selecione um ciclo disponível"/>;
}

export function CompanyPicker({companies, ...props}) {
  const options = useMemo(()=>cycleOptions(companies),[companies]);
  return <Picker {...props} options={options} plural="empresas" empty="Nenhuma empresa encontrada." placeholder="Selecione uma empresa"/>;
}

function Picker({options, plural, empty, placeholder, label, value, onSelect, disabled = false, checkboxes}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const large = options.length > compactLimit;
  const matches = large ? matchingCycles(options, query, status) : options;
  const start = offset < matches.length ? offset : 0;
  const visible = matches.slice(start, start + size);
  const selected = !checkboxes && options.find(item => item.id === value);
  const pinned = selected && !visible.includes(selected);
  const kinds = Object.keys(statuses).filter(key => options.some(o => o.status === key) || key === status);
  return <div className="cycle-picker" role="group" aria-label={label || "Ciclos para exportação"}>
    {large && <div className="cycle-filter">
      <label>Buscar por nome ou código
        <input type="search" value={query} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault();}} onChange={e => {setQuery(e.target.value); setOffset(0);}}/>
      </label>
      {kinds.length > 0 && <label>Situação da coleta
        <select value={status} onChange={e => {setStatus(e.target.value); setOffset(0);}}>
          <option value="">Todas</option>
          {kinds.map(key => <option value={key} key={key}>{statuses[key]}</option>)}
        </select>
      </label>}
      {(query || status) && <button className="secondary" type="button"
        onClick={() => {setQuery(''); setStatus(''); setOffset(0);}}>Limpar filtros</button>}
    </div>}
    {checkboxes ? <>
      {large && <p>{value.length} ciclo(s) selecionado(s) em todas as páginas</p>}
      {visible.map(item=><label key={item.id} title={item.id}>
        <input type="checkbox" value={item.id} checked={value.includes(item.id)}
          onChange={e=>onSelect(e.target.checked ? [...value,item.id] : value.filter(id=>id!==item.id))}/>
        {' '}{item.label}
      </label>)}
    </> : <label>{label}
      <select value={selected?.id || ''} disabled={disabled || !matches.length} onChange={e => onSelect(e.target.value)}>
        {!selected && <option disabled value="">{placeholder}</option>}
        {pinned && <option value={selected.id}>Atual · {selected.label}</option>}
        {visible.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </label>}
    {large && <div className="cycle-pages">
      <span role="status">{matches.length ? (start+1)+' a '+(start+visible.length)+' de '+matches.length+' '+plural :
        empty+' A seleção atual foi mantida.'}</span>
      {matches.length > size && <>
        <button type="button" className="secondary" disabled={!start} onClick={() => setOffset(start-size)}>Anteriores</button>
        <button type="button" className="secondary" disabled={start+size>=matches.length} onClick={() => setOffset(start+size)}>Próximos</button>
      </>}
    </div>}
  </div>;
}
