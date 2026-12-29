'use client';

import CyclePicker from './cycle-picker';
import {useCallback,useEffect,useRef,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import {Indicators} from './assessment-panel';
import MonitorAccess from './monitor-access';
import ParticipationDashboard from './participation-dashboard';

export default function IndividualParticipation({base,grants,target}){
  const companies=grants.filter(g=>g.role==='client_admin' || g.role==='client_monitor' && !grants.some(a=>a.role==='client_admin' && a.organization===g.organization));
  const [choice,setChoice]=useState(target?.org || ''),[open,setOpen]=useState(Boolean(target));
  const summary=useRef(null);
  useEffect(()=>{
    if(target && summary.current){
      summary.current.focus();
      summary.current.scrollIntoView({block:'start'});
    }
  },[target]);
  const org=choice?companies.find(g=>g.organization===choice):companies[0];
  if(!companies.length)return null;
  return <details data-area="ciclo" open={open} onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary ref={summary}>Adesão à coleta</summary>
    {open && (!org?<><p role="status">A empresa indicada está indisponível para esta conta.</p>
      <button onClick={()=>setChoice('')}>Escolher outra empresa</button></>:<>
      <p>Veja a proporção de trabalhadores que concluíram o questionário, no total e por grupo disponível.</p>
      {companies.length>1?<label>Empresa da coleta <select value={org.organization} onChange={e=>setChoice(e.target.value)}>
        {companies.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>:<p>{org.name}</p>}
      <MonitorCycles key={org.organization+org.role} base={base} org={org.organization}
        initialCycle={org.organization===target?.org?target.cycle:''} admin={org.role==='client_admin'}/>
    </>)}
  </details>;
}

function MonitorCycles({base,org,admin,initialCycle}){
  const path='/auth/organizations/'+org+'/participation';
  const {data,message}=useRecord(base,path);
  const [choice,setChoice]=useState(initialCycle);
  const cycle=choice?data?.find(c=>c.id===choice):data?.[0];
  return <>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhum ciclo disponível para acompanhamento.</p>}
    {data?.length>0 && !cycle && <><p role="status">Este ciclo está indisponível para acompanhamento.</p>
      <button onClick={()=>setChoice('')}>Escolher outro ciclo</button></>}
    {cycle && <><CyclePicker label="Ciclo acompanhado" cycles={data} value={cycle.id} onSelect={setChoice}/>
      <MonitorCycle key={cycle.id} base={base} path={path+'/'+cycle.id} admin={admin}/>
      {admin && <MonitorAccess key={'rh-'+cycle.id} base={base} org={org} cycle={cycle.id}/>}</>}</>;
}

function MonitorCycle({base,path,admin}){
  const access=useCallback((suffix,options)=>individualJSON(base,path+suffix,options),[base,path]);
  return <ParticipationDashboard access={access} renderPublished={admin?null:renderPublished}/>;
}

function renderPublished(view,download){
  const {scopes=[],reports=[],protected:small}=view.published || {};
  return <section>
    <h4>Resultados do questionário</h4>
    {view.status==='open' && <p>A coleta está em andamento. Você já pode acompanhar a adesão. As pontuações agregadas estarão disponíveis após o encerramento e a liberação.</p>}
    {view.status!=='open' && view.status!=='closed' && <p>Os resultados dependem do encerramento da coleta e da liberação técnica.</p>}
    {view.status==='closed' && (small?<p>Para proteger o anonimato, os resultados ficam indisponíveis quando há menos de cinco respostas válidas.</p>:
      scopes.length===0?<p>Os resultados do questionário aguardam liberação.</p>:
      scopes.map(scope=><details key={scope.id || 'company'}>
        <summary>{scope.name} · {scope.base} respostas válidas</summary>
        <Indicators rows={scope.indicators} scope={scope.name}/>
      </details>))}
    <h4>Relatórios</h4>
    {reports.length===0 && <p>Os relatórios assinados estarão disponíveis após a liberação de cada versão.</p>}
    {reports.map(report=><p key={report.id}>
      <button type="button" onClick={()=>download('/reports/'+report.id+'/pdf',report.name)}>
        Baixar PDF assinado · {report.title} · versão {report.version}
      </button>
    </p>)}
  </section>;
}
