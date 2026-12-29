'use client';

import {useEffect,useRef,useState} from 'react';
import CyclePicker from './cycle-picker';
import {request} from './demo-request';
import ParticipationPanel from './participation-panel';
import {Assessment} from './assessment-panel';

const pages={participation:'Adesão à coleta',survey:'Resultados do questionário',matrix:'Matriz de risco'};
export function openCycleResults(org,cycle,page) {
  window.dispatchEvent(new CustomEvent('rumo-open-results',{detail:{org,cycle,page}}));
}
export default function ResultsDesk({base,profile,org,label,choice}) {
  const container=useRef(null);
  const [open,setOpen]=useState(false),[selected,setSelected]=useState(choice);
  useEffect(()=>setSelected(choice),[choice]);
  const [page,setPage]=useState(['client','monitor'].includes(profile.mode)?'participation':'survey');
  useEffect(()=>{
    function navigate(e){
      if(e.detail.org!==org || !container.current)return;
      setSelected(e.detail.cycle);setPage(e.detail.page);
      container.current.open=true;setOpen(true);
      requestAnimationFrame(()=>{
        container.current?.querySelector('summary').focus();
        container.current?.scrollIntoView({block:'start'});
      });
    }
    window.addEventListener('rumo-open-results',navigate);return ()=>window.removeEventListener('rumo-open-results',navigate);
  },[org]);
  return <details ref={container} onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{label}</summary>{open && <Results base={base} profile={profile} org={org} page={page} setPage={setPage}
      selected={selected} setSelected={setSelected}/>}
  </details>;
}
function Results({base,profile,org,page,setPage,selected,setSelected}) {
  const [cycles,setCycles]=useState(null),[message,setMessage]=useState('');
  const participation=['client','monitor'].includes(profile.mode);
  const root='/organizations/'+org+'/cycles';
  useEffect(()=>{
    const c=new AbortController();let latest=0;
    async function load(){
      const token=++latest;
      try{
        const rows=await request(base,profile,root+'?view=index',{signal:c.signal});
        if(c.signal.aborted || token!==latest)return;
        setCycles(rows.filter(c=>c.mode==='official'));setMessage('');
      }catch(e){if(!c.signal.aborted && token===latest){setCycles([]);setMessage(e.message);}}
    }
    load();const timer=setInterval(load,15000);
    return ()=>{c.abort();clearInterval(timer);};
  },[base,profile,root]);
  const cycle=cycles?.find(c=>c.id===selected) || cycles?.[0];
  const day=s=>new Date(s).toLocaleDateString('pt-BR');
  const available=cycle?.status==='closed';
  const active=cycle?.status==='open';
  return <>
    {!cycles && <p role="status">Consultando os ciclos…</p>}
    {!message && cycles?.length===0 && <p>Nenhum ciclo oficial disponível.</p>}
    {cycle && <CyclePicker cycles={cycles} label="Ciclo da avaliação" value={cycle.id} onSelect={setSelected}/>}
    {message && <p role="alert">{message}</p>}
    {cycle && <>
      <p><strong>{available?'Coleta encerrada em '+day(cycle.closedAt):active?'Coleta em andamento':
        cycle.status==='expired'?'Prazo para responder encerrado. A coleta aguarda encerramento.':cycle.status==='suspended'?'Coleta temporariamente suspensa.':
        cycle.status==='scheduled'?'Abertura agendada.':'A coleta ainda não começou.'}</strong> {cycle.deadline && 'Prazo de resposta: '+day(cycle.deadline)+'.'}</p>
      <nav aria-label="Áreas de resultados">{Object.entries(pages).map(([k,v])=>
        (k!=='participation' || participation) && (profile.mode!=='monitor' || k==='participation') &&
        <button key={k} type="button" aria-pressed={page===k} onClick={()=>setPage(k)}>{v}</button>)}</nav>
      {page==='participation' && participation && (cycle.openedAt?<ParticipationPanel key={cycle.id} base={base} profile={profile} path={root+'/'+cycle.id}/>:
        <p>A adesão estará disponível quando a coleta começar.</p>)}
      {page!=='participation' && profile.mode!=='monitor' && (available?
        <Assessment key={cycle.id} base={base} profile={profile} path={root+'/'+cycle.id+'/assessment'} page={page}/>:
        <><p>{active?'A coleta está em andamento. Você já pode acompanhar a adesão. As pontuações agregadas estarão disponíveis após o encerramento e a liberação.':'Resultados ainda não disponíveis.'}</p>
          {participation && cycle.openedAt && <button type="button" onClick={()=>setPage('participation')}>Ver adesão à coleta</button>}</>)}
    </>}
  </>;
}
