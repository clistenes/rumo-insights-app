'use client';

import {useEffect,useState} from 'react';
import {request} from './demo-request';

export default function ParticipationPanel({base,profile,path}) {
  return <Dashboard base={base} profile={profile} path={path+'/participation'}/>;
}
function Dashboard({base,profile,path}) {
  const [sector,setSector]=useState('');
  const [view,setView]=useState(null),[message,setMessage]=useState('');
  useEffect(()=>{
    const c=new AbortController();let sequence=0;
    async function load(){
      const current=++sequence;
      try{const v=await request(base,profile,path,{signal:c.signal});if(!c.signal.aborted && sequence===current){setView(v);setMessage('');}}
      catch(e){if(!c.signal.aborted && sequence===current){setView(null);setMessage(e.message);}}
    }
    load();const timer=setInterval(load,15000);
    return ()=>{c.abort();clearInterval(timer);};
  },[base,profile,path]);
  async function download(){
    try{
      const blob=await request(base,profile,path+'/export',{binary:true});
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='adesao.csv';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }catch(e){setMessage(e.message);if(e.status===404)setView(null);}
  }
  const selectedSector=view?.sectors.find(s=>s.id===sector);
  return <>{view && <>
    <p>{view.days} dia(s) até o prazo final.{view.target && ' Meta de participação: '+view.target+'%.'}</p>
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
    <button type="button" onClick={download}>Baixar adesão em CSV</button>
  </>}{message && <p role="status">{message}</p>}</>;
}
