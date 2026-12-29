'use client';

import {useState,useEffect} from 'react';
import {CollectionStatus} from './cycle-overview';

export default function ParticipationDashboard({access,renderPublished}) {
  const [sector,setSector]=useState('');
  const [view,setView]=useState(null),[message,setMessage]=useState('');
  useEffect(()=>{
    const c=new AbortController();let sequence=0;
    async function load(){
      const current=++sequence;
      try{const v=await access('',{signal:c.signal});if(!c.signal.aborted && sequence===current){setView(v);setMessage('');}}
      catch(e){if(!c.signal.aborted && sequence===current){setView(null);setMessage(e.message);}}
    }
    load();const timer=setInterval(load,15000);
    window.addEventListener('focus',load);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[access]);
  async function download(path,name){
    try{
      const blob=await access(path,{binary:true});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }catch(e){setMessage(e.message);if(e.status===404 || e.status===401)setView(null);}
  }
  const selectedSector=view?.sectors.find(s=>s.id===sector);
  return <>{view && <>
    <CollectionStatus cycle={{status:view.status,collection:{...view.company,deadline:view.deadline,closedAt:view.closed}}}/>
    {view.status==='open' && <p>{view.days} dia(s) até o prazo final.</p>}
    {view.status==='expired' && <p>O prazo para responder terminou. O encerramento da coleta ainda não foi registrado.</p>}
    {view.target && <p>Meta de participação · {view.target}%</p>}
    <p>Para proteger o anonimato, opções que deixariam menos de cinco respondentes no grupo selecionado ou fora dele ficam indisponíveis.</p>
    {view.sectors.length>0 && <><label>Filtrar setor <select value={selectedSector?.id || ''} onChange={e=>setSector(e.target.value)}>
      <option value="">Todos</option>{view.sectors.map(s=><option value={s.id} key={s.id}>{s.label}</option>)}</select></label>
      <button type="button" onClick={()=>setSector('')}>Limpar filtros</button></>}
    <table><caption>Adesão por abrangência</caption><thead><tr><th>Abrangência</th><th>Concluídos</th><th>Elegíveis</th><th>Adesão</th></tr></thead>
      <tbody>{(selectedSector?[selectedSector]:[view.company,...view.sectors]).map((s,i)=><tr key={i}><th>{s.label}</th><td>{s.completed}</td><td>{s.eligible ?? '—'}</td>
        <td>{s.percent==null?'—':s.percent.toLocaleString('pt-BR')+'%'}{s.excess?' · conferir população':s.low?' · baixa':''}</td></tr>)}</tbody></table>
    {view.protectedSectors && <p>Há setores com contagem protegida por confidencialidade.</p>}
    {view.dates.length>0 && <table><caption>Questionários concluídos por dia</caption><thead><tr><th>Data em Fortaleza</th><th>Concluídos</th></tr></thead>
      <tbody>{view.dates.map(d=><tr key={d.label}><th>{d.label.split('-').reverse().join('/')}</th><td>{d.completed}</td></tr>)}</tbody></table>}
    {view.protectedDates && <p>Há datas com contagem protegida por confidencialidade.</p>}
    <button type="button" onClick={()=>download('/export','adesao.csv')}>Baixar adesão em CSV</button>
    {renderPublished?.(view,download)}
  </>}{message && <p role="status">{message}</p>}</>;
}
