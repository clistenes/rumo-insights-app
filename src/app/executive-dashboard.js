'use client';

import {CollectionStatus, InstrumentGuide} from './cycle-overview';
import {useEffect,useState} from 'react';
import {useModule} from './module-menu';
import {PlanCounts} from './execution-plan';
import {RecentUpdates} from './journey-tools';
import ProgramSummary from './program-summary';
import {openCycleResults} from './results-desk';
import {request} from './demo-request';

const statuses={draft:'Em preparação',scheduled:'Agendada',open:'Aberta',suspended:'Suspensa',expired:'Prazo vencido',closed:'Encerrada'};

export default function ExecutiveDashboard({base,profile,org,label,writable}){
  const [cycles,setCycles]=useState(null),[choice,setChoice]=useState(''),[error,setError]=useState('');
  const root='/organizations/'+org+'/dashboard';
  useEffect(()=>{
    const c=new AbortController();let seq=0;
    async function load(){
      const current=++seq;
      try{
        const rows=await request(base,profile,root,{signal:c.signal});
        if(!c.signal.aborted && seq===current){setCycles(rows);setError('');}
      }catch(e){if(!c.signal.aborted && seq===current){setCycles(null);setError(e.message);}}
    }
    load();window.addEventListener('rumo-cycle-changed',load);window.addEventListener('focus',load);
    return ()=>{c.abort();window.removeEventListener('rumo-cycle-changed',load);window.removeEventListener('focus',load);};
  },[base,profile,root]);
  const selected=cycles?.some(c=>c.id===choice)?choice:cycles?.[0]?.id;
  return <section aria-label={label}><h3 className="accessible">{label}</h3>
    {error && <p role="alert">{error}</p>}
    {cycles?.length===0 && <p>A empresa ainda não tem ciclo oficial.</p>}
    {selected && <><label>Ciclo do painel <select value={selected} onChange={e=>setChoice(e.target.value)}>
      {cycles.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <Overview key={selected} base={base} profile={profile} org={org} path={root+'/'+selected} cycle={selected} writable={writable}/></>}
  </section>;
}

function Overview({base,profile,org,path,cycle,writable}){
  const [view,setView]=useState(null),[error,setError]=useState(''),[preview,setPreview]=useState(false);
  const instrument=useModule('instrumento'), method=useModule('metodo'), results=useModule('resultados');
  const journey=useModule('v7journey');
  useEffect(()=>{
    let seq=0;const c=new AbortController();
    async function load(){
      const current=++seq;
      try{
        const data=await request(base,profile,path,{signal:c.signal});
        if(!c.signal.aborted && current===seq){setView(data);setError('');}
      }catch(e){if(!c.signal.aborted && current===seq){setView(null);setError(e.message);}}
    }
    load();const timer=setInterval(load,15000);window.addEventListener('rumo-cycle-changed',load);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('rumo-cycle-changed',load);};
  },[base,profile,path]);
  if(!view)return <p role="status">{error || 'Consultando o ciclo…'}</p>;
  const j=view.journey, next=j?.next, url='/organizations/'+org+'/cycles/'+cycle+'/journey';
  function openJourney(){
    const hash='#jornada/'+cycle+(next?'/'+encodeURIComponent(next.id):'');
    if(window.location.hash===hash)window.dispatchEvent(new Event('hashchange'));
    else window.location.hash=hash;
  }
  return <>
    <CollectionStatus cycle={view} onOpen={results ? ()=>openCycleResults(org,cycle,'participation') : null}/>
    {journey && <section className="journey-hero"><h4>{next?'Próxima atividade':journey.label}</h4>
    <p>{next?next.name:(j?'Todas as atividades resolvidas.':'Jornada ainda não iniciada.')}</p>
    {next?.due && <p>Prazo · {next.due.split('-').reverse().join('/')}</p>}
    {j?.assignedToMe && <p>Esta atividade foi atribuída a você.</p>}
    <button type="button" onClick={openJourney}>{j?'Continuar Jornada':'Abrir Jornada'}</button>
    {j && writable && <button type="button" className="secondary" onClick={()=>setPreview(true)}>Gerar resumo do programa</button>}
    <ProgramSummary base={base} profile={profile} url={url} opened={preview} close={()=>setPreview(false)}/>
  </section>}
    <h4>Visão geral</h4>
    <p>{view.name} · Coleta {statuses[view.status]?.toLowerCase()}</p>
    {j && <p>{j.done} de {j.total} atividades da Jornada resolvidas.</p>}
    <PlanCounts counts={view.plan}/>
    {view.matrixReleased?<button type="button" onClick={()=>openCycleResults(org,cycle,'matrix')}>Consultar matriz liberada</button>:
      <p>A classificação de riscos ainda não está disponível no painel.</p>}
    {instrument && <InstrumentGuide value={view.instrument} methodLabel={method?.label} instrumentLabel={instrument.label}/>}
    {journey && writable && <RecentUpdates base={base} profile={profile} url={url}/>}
  </>;
}
