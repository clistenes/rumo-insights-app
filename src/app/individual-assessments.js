'use client';

import {useMemo,useState} from 'react';
import ReevaluationPanel from './reevaluation-panel';
import {EditionReviews} from './journey-editions';
import FeedbackPanel from './feedback-panel';
import ReportPanel from './report-panel';
import {Assessment} from './assessment-panel';
import {individualAPI,individualJSON,useRecord} from './individual-request';

function request(base,profile,path,options){
  return individualJSON(base,path,options);
}

export default function IndividualAssessments({base,grants}){
  const companies=grants.filter((g,i)=>['cycle_reviewer','client_admin'].includes(g.role) &&
    grants.findIndex(other=>other.organization===g.organization && ['cycle_reviewer','client_admin'].includes(other.role))===i);
  const [choice,setChoice]=useState(''),[open,setOpen]=useState(false);
  const org=companies.find(g=>g.organization===choice) || companies[0];
  if(!org)return null;
  const roles=grants.filter(g=>g.organization===org.organization).map(g=>g.role);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Resultados e matriz de riscos</summary>
    {open && <>{companies.length>1?<label>Empresa avaliada <select value={org.organization} onChange={e=>setChoice(e.target.value)}>
      {companies.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>:<p>{org.name}</p>}
      {roles.includes('cycle_reviewer') && grants.some(g=>g.role==='method_reviewer') && <EditionReviews key={'editions-'+org.organization} base={base} org={org.organization} request={individualAPI}/>}
      <AssessmentCycles key={org.organization} base={base} org={org.organization} reviewer={roles.includes('cycle_reviewer')} client={roles.includes('client_admin')}/></>}
  </details>;
}

export function AssessmentCycles({base,org,reviewer=false,client=false,partner=false,partnerEdit=false}){
  const root='/auth/organizations/'+org;
  const {data,message}=useRecord(base,root+'/assessments');
  const [choice,setChoice]=useState(''),[page,setPage]=useState('results');
  const cycle=data?.find(c=>c.id===choice) || data?.[0];
  const profile=useMemo(()=>({individual:true,partnerEdit,mode:reviewer?'reviewer':partner?'consultant':'client',client,listening:cycle?.listening,canWrite:cycle?.canWrite}),[reviewer,partner,partnerEdit,client,cycle?.listening,cycle?.canWrite]);
  return <>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhuma coleta oficial encerrada disponível.</p>}
    {cycle && <><label>Ciclo avaliado <select value={cycle.id} onChange={e=>setChoice(e.target.value)}>
      {data.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Produto <select value={page} onChange={e=>setPage(e.target.value)}><option value="results">Resultados do questionário</option>
        <option value="matrix">Matriz e inventário</option></select></label>
      <ReevaluationPanel key={'reevaluation-'+cycle.id} base={base} profile={profile} url={root+'/cycles/'+cycle.id+'/reevaluation'} request={request}/>
      <Assessment key={cycle.id} base={base} profile={profile} path={root+'/cycles/'+cycle.id+'/assessment'} page={page} request={request}/>
      {!partner && cycle.reports && <>{reviewer && <ReportPanel base={base} profile={profile} path={root+'/cycles/'+cycle.id} request={request}/>}
        <FeedbackPanel base={base} profile={profile} path={root+'/cycles/'+cycle.id} documentsPath={root+'/cycles/'+cycle.id+'/feedback/originals'} request={request}/></>}</>}
  </>;
}
