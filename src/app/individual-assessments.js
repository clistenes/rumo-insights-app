'use client';

import CyclePicker from './cycle-picker';
import {useEffect,useMemo,useRef,useState} from 'react';
import ReevaluationPanel from './reevaluation-panel';
import {EditionReviews} from './journey-editions';
import FeedbackPanel from './feedback-panel';
import ReportPanel, {guardEditorialClose} from './report-panel';
import PlanOpinions from './plan-opinions';
import {Assessment} from './assessment-panel';
import {individualAPI,individualJSON,useRecord} from './individual-request';

export function allowEditorialNavigation(root){
  return !root?.querySelector('[data-editor-pending]') ||
    window.confirm('Há uma redação de relatório ou devolutiva ainda não salva. Descartar as alterações e continuar?');
}

function request(base,profile,path,options){
  return individualJSON(base,path,options);
}

export default function IndividualAssessments({base,grants,target}){
  const companies=grants.filter((g,i)=>['cycle_reviewer','client_admin'].includes(g.role) &&
    grants.findIndex(other=>other.organization===g.organization && ['cycle_reviewer','client_admin'].includes(other.role))===i);
  const [choice,setChoice]=useState(target?.org || ''),[open,setOpen]=useState(Boolean(target));
  const summary=useRef(null);
  const [requested,setRequested]=useState(null);
  useEffect(()=>{
    const node=summary.current?.parentElement;
    function select(event){setRequested({page:event.detail});setOpen(true);}
    node?.addEventListener("rumo-assessment-product",select);
    return ()=>node?.removeEventListener("rumo-assessment-product",select);
  });
  useEffect(()=>{
    if(target && summary.current){
      summary.current.focus();
      summary.current.scrollIntoView({block:'start'});
    }
  },[target]);
  const org=choice?companies.find(g=>g.organization===choice):companies[0];
  if(!org)return choice?<section><p role="status">A empresa selecionada está indisponível para consulta da matriz.</p>
    {companies.length>0 && <button onClick={()=>setChoice('')}>Escolher empresa avaliada</button>}</section>:null;
  const roles=grants.filter(g=>g.organization===org.organization).map(g=>g.role);
  return <details data-area="resultados" data-assessment-products="" open={open} onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary ref={summary} onClick={guardEditorialClose}>Resultados e matriz de riscos</summary>
    {open && <>{companies.length>1?<label>Empresa avaliada <select value={org.organization} onChange={e=>{if(allowEditorialNavigation(e.currentTarget.closest("details")))setChoice(e.target.value);}}>
      {companies.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>:<p>{org.name}</p>}
      {roles.includes('cycle_reviewer') && grants.some(g=>g.role==='method_reviewer') && <EditionReviews key={'editions-'+org.organization} base={base} org={org.organization} request={individualAPI}/>}
      <AssessmentCycles requested={requested} key={org.organization} initialPage={target?.product} initialCycle={target?.org===org.organization?target.cycle:null} base={base} org={org.organization} reviewer={roles.includes('cycle_reviewer')} client={roles.includes('client_admin')}/></>}
  </details>;
}

export function AssessmentCycles({base,org,requested,reviewer=false,client=false,partner=false,partnerEdit=false,initialCycle=null,initialPage='matrix'}){
  const region=useRef(null);
  const root='/auth/organizations/'+org;
  const {data,message}=useRecord(base,root+'/assessments');
  const [choice,setChoice]=useState(initialCycle || ''),[page,setPage]=useState(initialCycle?initialPage:'results');
  useEffect(()=>{if(requested)setPage(requested.page);},[requested]);
  const cycle=choice?data?.find(c=>c.id===choice):data?.[0];
  // Keep the selected cycle stable when a poll inserts a newer cycle at the top.
  useEffect(()=>{if(!choice && cycle)setChoice(cycle.id);},[choice,cycle?.id]);
  const profile=useMemo(()=>({individual:true,partnerEdit,mode:reviewer?'reviewer':partner?'consultant':'client',client,listening:cycle?.listening,canWrite:cycle?.canWrite}),[reviewer,partner,partnerEdit,client,cycle?.listening,cycle?.canWrite]);
  return <div ref={region}>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhuma coleta oficial encerrada disponível.</p>}
    {data && choice && !cycle && <p role="status">O ciclo indicado está indisponível para consulta.</p>}
    {data?.length>0 && <CyclePicker cycles={data} label="Ciclo avaliado" value={cycle?.id} onSelect={id=>{if(id!==cycle?.id && allowEditorialNavigation(region.current))setChoice(id);}}/>}
    {cycle && <>
      <label>Produto <select value={page} onChange={e=>setPage(e.target.value)}><option value="results">Resultados do questionário</option>
        <option value="matrix">Matriz e inventário</option></select></label>
      <ReevaluationPanel key={'reevaluation-'+cycle.id} base={base} profile={profile} url={root+'/cycles/'+cycle.id+'/reevaluation'} request={request}/>
      <Assessment key={cycle.id} base={base} profile={profile} path={root+'/cycles/'+cycle.id+'/assessment'} page={page} request={request}/>
      {cycle.planAvailable && (reviewer || partnerEdit) &&
        <PlanOpinions key={'opinions-'+cycle.id} base={base} path={root+'/cycles/'+cycle.id+'/plan-opinions'} technical editable={cycle.canWrite}/>}
      {!partner && cycle.reports && <>{reviewer && <ReportPanel base={base} profile={profile} path={root+'/cycles/'+cycle.id} request={request}/>}
        <FeedbackPanel base={base} profile={profile} path={root+'/cycles/'+cycle.id} documentsPath={root+'/cycles/'+cycle.id+'/feedback/originals'} request={request}/></>}</>}
  </div>;
}
