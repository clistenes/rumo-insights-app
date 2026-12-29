'use client';

import {ClientAuthorizations} from './technical-access';
import CyclePicker from './cycle-picker';
import {CollectionStatus, InstrumentGuide} from './cycle-overview';
import JourneyStages from './journey-stages';
import StructurePanel from './structure-panel';
import CycleRequests from './cycle-requests';
import ReportLogo from './report-logo';
import TransferPanel from './transfer-panel';
import {PlanCounts} from './plan-project';
import {IndividualProject} from './individual-plans';
import {EditionNotice} from './journey-editions';
import {CycleHistory} from './cycle-settings';
import JourneyMail from './journey-mail';
import JourneyUpdates from './journey-updates';
import IndividualCollection from './individual-collection';
import IndividualCycleDraft from './individual-cycle-draft';
import IndividualProgram from './individual-program';
import Structure from './journey-structure';
import JourneyFiles from './journey-files';
import CycleEvidence from './cycle-evidence';
import JourneyShortcut from './journey-shortcut';
import AssignmentForm from './journey-assignment-form';
import PreliminaryRecords from './preliminary-records';
import ActivityForm, {statuses as progress,allowJourneyNavigation} from './journey-activity-form';
import IndividualDocuments from './individual-documents';
import IndividualContacts from './individual-contacts';
import IndividualInvitations from './individual-invitations';
import {useRecord,individualJSON,individualAPI} from './individual-request';
import {useCallback,useEffect,useRef,useState} from 'react';

const states={draft:'Em preparação',scheduled:'Agendada',open:'Aberta',suspended:'Suspensa',expired:'Prazo vencido',closed:'Encerrada'};
const date=value=>value?.split('-').reverse().join('/');
export default function IndividualWorkspace({base,grants,target,onOpenMatrix,onOpenAttendance,onPanel,account}){
  const companies=grants.filter(g=>g.role==='client_admin' || g.role==='journey_member' && !grants.some(a=>a.organization===g.organization && a.role==='client_admin'));
  const [choice,setChoice]=useState(target?.org || '');
  const org=choice?companies.find(g=>g.organization===choice):companies[0];
  if(!org)return target || choice?<section aria-label="Painel da empresa">
    <p role="status">A empresa indicada está indisponível para esta conta.</p>
    {companies.length>0 && <button onClick={()=>setChoice('')}>Escolher outra empresa</button>}
  </section>:null;
  const team=org.role==='journey_member',title=team?'Jornadas da equipe':'Painel da empresa';
  return <section aria-label={title} data-area="v8dashboard"><h2>{title}</h2>
    {companies.length>1?<label>Empresa <select value={org.organization} onChange={async e=>{const id=e.target.value;if(await allowJourneyNavigation())setChoice(id);}}>
      {companies.map(o=><option key={o.organization} value={o.organization}>{o.name}</option>)}</select></label>:<p>{org.name}</p>}
    <Cycles key={org.organization+org.role} base={base} team={team} org={org.organization} account={account} name={org.name} onPanel={onPanel} onOpenAttendance={onOpenAttendance} onOpenMatrix={onOpenMatrix} target={target?.org===org.organization?target:null} path={'/auth/organizations/'+org.organization+(team?'/journeys':'/dashboard')}/>
    {!team && <><StructurePanel key={'structure-'+org.organization} base={base} org={org.organization} request={individualAPI}/><CycleRequests request={individualAPI} base={base} org={org.organization}/><IndividualContacts base={base} org={org.organization}/><IndividualInvitations base={base} org={org.organization}/><ClientAuthorizations key={"authorizations-"+org.organization} base={base} org={org.organization}/><ReportLogo key={'logo-'+org.organization} base={base} org={org.organization} request={individualAPI}/><TransferPanel key={org.organization} base={base} org={org.organization} request={individualAPI}/></>}
  </section>;
}
function Cycles({base,path,team,org,target,onOpenMatrix,onOpenAttendance,onPanel,account,name}){
  const [choice,setChoice]=useState(target?.cycle || ''),[version,setVersion]=useState(0);
  const {data,message}=useRecord(base,path,version);
  const cycle=choice?data?.find(c=>c.id===choice):data?.[0];
  useEffect(()=>{onPanel?.({account,org,name,cycle:cycle?.name});},[onPanel,account,org,name,cycle?.name]);
  return <>{message && <p role="status">{message}</p>}
    {!team && <IndividualCycleDraft selectedID={cycle?.id} version={version} base={base} path={path.replace(/\/dashboard$/,'/cycles/preparation')} created={id=>{setChoice(id);setVersion(v=>v+1);}}/>}
    {data?.length===0 && <p>Nenhum ciclo oficial disponível.</p>}
    {data && choice && !cycle && <><p role="status">O ciclo indicado está indisponível para esta conta.</p>
      {data.length>0 && <button onClick={()=>setChoice('')}>Escolher outro ciclo</button>}</>}
    {cycle && <><CyclePicker cycles={data} label="Ciclo do painel" value={cycle?.id} onSelect={async id=>{if(await allowJourneyNavigation())setChoice(id);}}/>
      {team?<Journey key={cycle.id} team initialActivity={target?.cycle===cycle.id?target.activity:null} base={base} path={path+'/'+cycle.id} version={version} refresh={()=>setVersion(v=>v+1)}/>:
        <Cycle key={cycle.id} onOpenMatrix={product=>onOpenMatrix(org,cycle.id,product)} onOpenAttendance={()=>onOpenAttendance(org,cycle.id)} initialActivity={target?.cycle===cycle.id?target.activity:null} base={base} org={org} path={path+'/'+cycle.id}/>}</>}</>;
}
function Cycle({base,path,org,initialActivity,onOpenMatrix,onOpenAttendance}){
  const [measures,setMeasures]=useState(false);
  const [source,setSource]=useState(null);
  const planPanel=useRef(null);
  async function openSource(origin,link){
    if(origin==='journey'){
      if(!await allowJourneyNavigation())return;
      setOpen(true);
    }else if(planPanel.current){
      planPanel.current.open=true;
    }
    setSource({origin,...link});
  }
  const preliminary=useCallback(options=>individualJSON(base,path+'/preliminary',options),[base,path]);
  const [version,setVersion]=useState(0);
  const {data,message}=useRecord(base,path,version);
  const [open,setOpen]=useState(Boolean(initialActivity));
  if(!data)return <p role="status">{message || 'Consultando o ciclo…'}</p>;
  const j=data.journey,plan=data.plan;
  return <>
    {data.hasReport && <p role="status" className="collective-alert">Empresa toda · relato sob apuração</p>}
    <CollectionStatus cycle={data} onOpen={onOpenAttendance}/>
    {data.collection && <section className="card cycle-results">
      <h3>Resultados do questionário</h3>
      {data.status==='open' && <p>A coleta está em andamento. Você já pode acompanhar a adesão. As pontuações agregadas estarão disponíveis após o encerramento e a liberação.</p>}
      {data.status==='expired' && <p>O prazo para responder terminou. O encerramento da coleta ainda não foi registrado.</p>}
      {data.status==='suspended' && <p>A coleta está temporariamente suspensa.</p>}
      {data.status==='closed' && !data.resultsReleased && <p>Os resultados dependem de base suficiente e liberação técnica.</p>}
      <button type="button" className="secondary" disabled={!data.resultsReleased || !data.matrixLinkAvailable} onClick={()=>onOpenMatrix('results')}>
        {data.resultsReleased && data.matrixLinkAvailable?'Consultar resultados do questionário':'Resultados ainda não disponíveis'}
      </button>
    </section>}
    {data.matrixReleased && data.matrixLinkAvailable && <Priorities key={path} base={base} path={path.replace('/dashboard/','/cycles/')+'/assessment'} open={()=>onOpenMatrix('matrix')}/>}
    {data.journeyAvailable && <section data-area="v7journey" data-label="Jornada de gestão" className="journey-hero"><h3>{!j?'Jornada do ciclo':j.next?'Próxima atividade':'Jornada concluída'}</h3>
    {j?.next && <p>{j.next.name}{j.next.due && ' · prazo '+date(j.next.due)}</p>}
    <IndividualJourneyVisit base={base} path={path+'/journey'}/>
    {j?.assignedToMe && <p>Esta atividade foi atribuída a você.</p>}
    <button data-journey-toggle="" aria-expanded={open} onClick={async ()=>{if(!open || await allowJourneyNavigation())setOpen(!open);}}>{open?'Fechar Jornada':j?.next?'Continuar Jornada':'Consultar Jornada'}</button>
    {open && <Journey source={source?.origin==='journey'?source:null} hasEvidence={data.evidenceAvailable} initialActivity={initialActivity} preliminary={data.preliminaryAvailable} base={base} path={path+'/journey'} version={version} refresh={()=>setVersion(v=>v+1)}/>}
    {j && <IndividualProgram base={base} path={path+'/journey'} editable={data.canWrite} coordinator={j.coordinator}
      revision={j.coordinationRevision} refresh={()=>setVersion(v=>v+1)}/>}
  </section>}
    {data.canWrite && <IndividualCollection org={org} base={base} path={path.replace('/dashboard/','/cycles/')+'/commands'} refresh={()=>setVersion(v=>v+1)}/>}
    {data.preliminaryAvailable && <PreliminaryRecords access={preliminary} editable={data.canWrite} cycleId={data.id} poll/>}
    {plan && <details ref={planPanel} data-area="plano" onToggle={e=>{if(e.target===e.currentTarget)setMeasures(e.currentTarget.open);}}>
      <summary>Medidas e execuções do plano</summary>
      {measures && <IndividualProject target={source?.origin==='plan'?source:null} base={base} path={path.replace('/dashboard/','/plans/')} sourcePath={data.preliminaryAvailable?path+'/preliminary':null}
        editable={data.canWrite} onChange={()=>setVersion(v=>v+1)}/>}
    </details>}
    {data.evidenceAvailable && <CycleEvidence base={base} path={path} plan={Boolean(plan)} journey={Boolean(data.journeyAvailable && j)} openSource={openSource}/>}
    {data.documentsAvailable && <IndividualDocuments base={base} path={path+'/documents'} editable={data.canWrite}/>}
    {data.cycleHistoryAvailable && <CycleHistory base={base} path={path.slice(5).replace('/dashboard/','/cycles/')+'/history'} request={individualAPI} revision={version}/>}
    <InstrumentGuide value={data.instrument}/>
    <h3>Visão geral</h3><p>Coleta · {states[data.status]}</p>
    {j && <p>Jornada · {j.done} de {j.total} atividades resolvidas.</p>}
    <PlanCounts counts={plan}/>
    {data.matrixReleased && data.matrixLinkAvailable?<button onClick={()=>onOpenMatrix("matrix")}>Abrir matriz de risco liberada</button>:
      <p>{data.matrixReleased?'Matriz de risco liberada no histórico do ciclo.':'Classificação de risco ainda indisponível.'}</p>}
  </>;
}
function Priorities({base,path,open}){
  const {data}=useRecord(base,path);
  if(!data?.release?.risk_matrix)return null;
  const priority=['Crítico','Alto','Moderado','Baixo'];
  const risks=(data.scopes || []).flatMap(scope=>(scope.risks || []).map(risk=>{
    const review=data.reviews?.find(r=>r.sector===(scope.id || '') && r.hazard===risk.name);
    return {...risk,scope:scope.name,base:scope.base,level:review?.level || risk.level};
  })).filter(r=>r.level==='Alto' || r.level==='Crítico' || r.underReview)
    .sort((a,b)=>priority.indexOf(a.level)-priority.indexOf(b.level) || b.prevalence-a.prevalence);
  return <section className="card cycle-results">
    <h3>Principais riscos e alertas</h3>
    {risks.length===0?<p>Não há riscos altos, críticos ou sob apuração na matriz liberada.</p>:
      <ul>{risks.slice(0,5).map((r,i)=><li key={i}><b>{r.name}</b> · {r.scope} · {r.level} · {r.base} respostas válidas{r.underReview && ' · Sob apuração'}</li>)}</ul>}
    <button className="secondary" onClick={open}>Ver matriz de risco</button>
  </section>;
}

function Journey({base,path,version,refresh,preliminary,team=false,initialActivity,source,hasEvidence}){
  const files=useCallback((suffix,options)=>individualJSON(base,path+'/evidence'+suffix,options),[base,path]);
  const {data,message}=useRecord(base,path,version);
  const [busy,setBusy]=useState(false);
  const [choice,setChoice]=useState(initialActivity || ''),[error,setError]=useState('');
  const activitySelect=useRef(null);
  const loaded=Boolean(data);
  useEffect(()=>{
    if(!loaded || !source)return;
    setChoice(source.id);
    activitySelect.current?.focus();
    activitySelect.current?.scrollIntoView({block:'center'});
  },[source,loaded]);
  if(!data)return <p role="status">{message || 'Consultando a Jornada…'}</p>;
  const tasks=data.activities,task=choice?tasks.find(t=>t.id===choice):(tasks.find(t=>t.id===data.next?.id) || tasks[0]);
  const stage=data.stages?.find(s=>s.name===task?.stage);
  function privateDraft(command){
    return individualJSON(base,path+'/drafts/'+encodeURIComponent(task.id),command?{method:'POST',body:command}:{});
  }
  async function write(endpoint,body){
    await individualJSON(base,path+'/'+endpoint,{method:'POST',body});
    refresh();
  }
  async function start(){
    setBusy(true);setError('');
    try{await write('start');}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section><h4>Jornada · {data.name}</h4>
    {team && <IndividualJourneyVisit base={base} path={path}/>}
    {data.showFarol && <p>Método FAROL</p>}
    {data.edition && <EditionNotice data={data} canAdopt={!team && data.canAdoptEdition} busy={busy} onAdopt={async body=>{
      if(!await allowJourneyNavigation())throw new Error('A atividade continua em edição.');
      setBusy(true);
      try{await individualJSON(base,path.replace('/dashboard/','/cycles/')+'/edition',{method:'POST',body});refresh();}
      finally{setBusy(false);}
    }}/>}
    {!data.started && (data.canWrite?<button disabled={busy} onClick={start}>Iniciar Jornada deste ciclo</button>:<p>Jornada ainda não iniciada.</p>)}
    {choice && !task && <><p role="status">A atividade indicada está indisponível para esta conta.</p>
      {tasks.length>0 && <button onClick={()=>setChoice('')}>Escolher outra atividade</button>}</>}
    {task && <JourneyStages tasks={tasks} current={task.id} selector={activitySelect} change={setChoice}>
      <label>Atividade <select ref={activitySelect} value={task.id} onChange={async e=>{const id=e.target.value;if(await allowJourneyNavigation())setChoice(id);}}>
      {tasks.map(t=><option key={t.id} value={t.id}>{t.stage} · {t.name}</option>)}</select></label>
      {stage && <details key={stage.name}><summary>Orientações da etapa · {stage.name}</summary>
        {[['Propósito',stage.purpose],['Resultado esperado',stage.outcome],['Fundamento',stage.basis],['Exemplo',stage.example],['Erro a evitar',stage.mistake]].filter(([,value])=>value).map(([label,value])=><p key={label}><strong>{label}</strong> · {value}</p>)}</details>}
      <h4>{task.name}</h4><p>{task.guide}</p><p>Exemplo de evidência · {task.evidence}</p>
      <p>{progress[task.status]}{task.responsible && ' · '+task.responsible}{task.due && ' · prazo '+date(task.due)}</p>
      {!team && task.id!=='1.4' && <JourneyShortcut key={task.id} task={task}/>}
      {task.id==='1.4' && preliminary && <button type="button" id={'journey-preliminary-'+data.id} onClick={()=>{
        setChoice(task.id);
        const target=document.getElementById('preliminary-'+data.id);
        if(target){target.open=true;target.querySelector('summary')?.focus();target.scrollIntoView({block:'center'});}
      }}>Abrir levantamento preliminar</button>}
      {!team && data.canWrite && stage && <Structure key={'structure-'+task.id} stage={{...stage,activities:tasks.filter(t=>t.stage===stage.name)}}
        task={task} revision={data.structureRevision} save={async input=>{
          if(!await allowJourneyNavigation())throw new Error('A edição da atividade continua aberta.');
          try{await write('structure',input);setChoice(input.activity);}catch(e){if(e.status===409)refresh();throw e;}
        }}/>}
      {data.canWrite && task.editable && <ActivityForm key={task.id} task={task} current={task} reload={refresh} privateDraft={privateDraft}
        save={async (fields,revision)=>{setChoice(task.id);await privateDraft({action:'publish',revision,fields});refresh();}}/>}
      <JourneyFiles embedded={hasEvidence} key={'files-'+task.id} access={files} activities={tasks} task={task} editable={data.canWrite && task.editable}
        accessRevision={data.accessRevision} selectTask={async id=>{
          if(!await allowJourneyNavigation())return;
          setChoice(id);
          activitySelect.current?.focus();
        }} poll/>
      {!team && data.canWrite && data.started && <JourneyMail key={'mail-'+task.id} base={base} url={path.slice(5)} request={individualAPI} activity={task.id} revision={task.history[0]?.revision || 0}/>}
      {!team && data.canWrite && <IndividualPermissions key={'access-'+task.id} base={base} path={path+'/permissions'} task={task} refresh={refresh}/>}
      {task.history.length>0 && <details><summary>Histórico da atividade ({task.history.length})</summary>
        {task.history.map(h=><article key={h.revision}><strong>{progress[h.status]} · revisão {h.revision}</strong>
          <p>{h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>
          {h.responsible && <p>Responsável · {h.responsible}</p>}{h.due && <p>Prazo · {date(h.due)}</p>}
          {h.started && <p>Início · {date(h.started)}</p>}{h.finished && <p>Conclusão · {date(h.finished)}</p>}
          {h.note && <p>{h.note}</p>}</article>)}</details>}
    </JourneyStages>}
    {error && <p role="alert">{error}</p>}</section>;
}

function IndividualPermissions({base,path,task,refresh}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>Permissões e designações</summary>
    {open && <EditPermissions base={base} path={path} task={task} refresh={refresh}/>}</details>;
}
function EditPermissions({base,path,task,refresh}){
  const [version,setVersion]=useState(0),[notice,setNotice]=useState('');
  const {data,message}=useRecord(base,path,version);
  async function save(fields){
    try{
      await individualJSON(base,path,{method:'POST',body:fields});
      setNotice('Permissões e designações salvas.');refresh();
    }finally{setVersion(v=>v+1);}
  }
  return <>{data && <AssignmentForm key={task.id+'-'+data.revision} task={task} members={data.members} mode={data.mode}
    revision={data.revision} assignments={data.assignments} save={save}/>}
    {(message || notice) && <p role="status">{message || notice}</p>}</>;
}

function IndividualJourneyVisit({base,path}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  useEffect(()=>{
    let n=0;const c=new AbortController();
    async function load(){
      const seq=++n;
      try{
        const visit=await individualJSON(base,path+'/visit',{method:'POST',signal:c.signal});
        if(seq===n && !c.signal.aborted){setData(visit);setError('');}
      }catch(e){if(seq===n && !c.signal.aborted){setData(null);setError(e.message);}}
    }
    load();window.addEventListener('focus',load);const timer=setInterval(load,30000);
    return ()=>{c.abort();window.removeEventListener('focus',load);clearInterval(timer);};
  },[base,path,revision]);
  async function change(receive){
    setBusy(true);
    try{
      await individualJSON(base,path+'/preference',{method:'POST',body:{receive}});
      setData(v=>v && {...v,receive});setRevision(r=>r+1);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <JourneyUpdates updates={data?.updates} error={error}>
    {data && <label><input type="checkbox" checked={data.receive} disabled={busy} onChange={e=>change(e.target.checked)}/>Receber atualizações da Jornada deste ciclo</label>}
  </JourneyUpdates>;
}
