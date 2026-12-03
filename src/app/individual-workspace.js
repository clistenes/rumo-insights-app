'use client';

import {IndividualProject} from './individual-plans';
import JourneyUpdates from './journey-updates';
import Structure from './journey-structure';
import JourneyFiles from './journey-files';
import AssignmentForm from './journey-assignment-form';
import PreliminaryRecords from './preliminary-records';
import ActivityForm, {statuses as progress,allowJourneyNavigation} from './journey-activity-form';
import IndividualDocuments from './individual-documents';
import IndividualInvitations from './individual-invitations';
import {useRecord,individualJSON} from './individual-request';
import {useCallback,useEffect,useState} from 'react';

const states={draft:'Em preparação',scheduled:'Agendada',open:'Aberta',suspended:'Suspensa',expired:'Prazo vencido',closed:'Encerrada'};
const date=value=>value?.split('-').reverse().join('/');
export default function IndividualWorkspace({base,grants}){
  const companies=grants.filter(g=>g.role==='client_admin' || g.role==='journey_member' && !grants.some(a=>a.organization===g.organization && a.role==='client_admin'));
  const [choice,setChoice]=useState('');
  const org=companies.find(g=>g.organization===choice) || companies[0];
  if(!org)return null;
  const team=org.role==='journey_member',title=team?'Jornadas da equipe':'Painel da empresa';
  return <section aria-label={title}><h2>{title}</h2>
    {companies.length>1?<label>Empresa <select value={org.organization} onChange={e=>{if(allowJourneyNavigation())setChoice(e.target.value);}}>
      {companies.map(o=><option key={o.organization} value={o.organization}>{o.name}</option>)}</select></label>:<p>{org.name}</p>}
    <Cycles key={org.organization+org.role} base={base} team={team} path={'/auth/organizations/'+org.organization+(team?'/journeys':'/dashboard')}/>
    {!team && <IndividualInvitations base={base} org={org.organization}/>}
  </section>;
}
function Cycles({base,path,team}){
  const {data,message}=useRecord(base,path);
  const [choice,setChoice]=useState(''),[version,setVersion]=useState(0);
  const cycle=data?.find(c=>c.id===choice) || data?.[0];
  return <>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhum ciclo oficial disponível.</p>}
    {cycle && <><label>Ciclo do painel <select value={cycle.id} onChange={e=>{if(allowJourneyNavigation())setChoice(e.target.value);}}>
      {data.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {team?<Journey key={cycle.id} team base={base} path={path+'/'+cycle.id} version={version} refresh={()=>setVersion(v=>v+1)}/>:
        <Cycle key={cycle.id} base={base} path={path+'/'+cycle.id}/>}</>}</>;
}
function Cycle({base,path}){
  const [measures,setMeasures]=useState(false);
  const preliminary=useCallback(options=>individualJSON(base,path+'/preliminary',options),[base,path]);
  const [version,setVersion]=useState(0);
  const {data,message}=useRecord(base,path,version);
  const [open,setOpen]=useState(false);
  if(!data)return <p role="status">{message || 'Consultando o ciclo…'}</p>;
  const j=data.journey,plan=data.plan;
  return <>{data.journeyAvailable && <section><h3>{!j?'Jornada do ciclo':j.next?'Próxima atividade':'Jornada concluída'}</h3>
    {j?.next && <p>{j.next.name}{j.next.due && ' · prazo '+date(j.next.due)}</p>}
    <IndividualJourneyVisit base={base} path={path+'/journey'}/>
    {j?.assignedToMe && <p>Esta atividade foi atribuída a você.</p>}
    <button aria-expanded={open} onClick={()=>{if(!open || allowJourneyNavigation())setOpen(!open);}}>{open?'Fechar Jornada':'Consultar Jornada'}</button>
    {open && <Journey preliminary={data.preliminaryAvailable} base={base} path={path+'/journey'} version={version} refresh={()=>setVersion(v=>v+1)}/>}
  </section>}
    {data.preliminaryAvailable && <PreliminaryRecords access={preliminary} editable={data.canWrite} cycleId={data.id} poll/>}
    {plan && <details onToggle={e=>{if(e.target===e.currentTarget)setMeasures(e.currentTarget.open);}}>
      <summary>Medidas e execuções do plano</summary>
      {measures && <IndividualProject base={base} path={path.replace('/dashboard/','/plans/')} sourcePath={data.preliminaryAvailable?path+'/preliminary':null}
        editable={data.canWrite} onChange={()=>setVersion(v=>v+1)}/>}
    </details>}
    {data.documentsAvailable && <IndividualDocuments base={base} path={path+'/documents'} editable={data.canWrite}/>}
    <h3>Visão geral</h3><p>Coleta · {states[data.status]}</p>
    {j && <p>Jornada · {j.done} de {j.total} atividades resolvidas.</p>}
    {plan && <p>Plano de ação · {plan.measures} medidas · {plan.completed} de {plan.executions} execuções concluídas · {plan.overdue} atrasadas · {plan.pendingProof} com evidência pendente.</p>}
    <p>{data.matrixReleased?'Matriz de risco liberada.':'Classificação de risco ainda indisponível.'}</p>
  </>;
}
function Journey({base,path,version,refresh,preliminary,team=false}){
  const files=useCallback((suffix,options)=>individualJSON(base,path+'/evidence'+suffix,options),[base,path]);
  const {data,message}=useRecord(base,path,version);
  const [busy,setBusy]=useState(false);
  const [choice,setChoice]=useState(''),[error,setError]=useState('');
  if(!data)return <p role="status">{message || 'Consultando a Jornada…'}</p>;
  const tasks=data.activities,task=tasks.find(t=>t.id===choice) || tasks.find(t=>t.id===data.next?.id) || tasks[0];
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
  async function download(){
    try{
      const url=path.replace(/\/journey$/,'/summary/'+data.summary.id);
      const r=await fetch(new URL(url,base),{credentials:'include',cache:'no-store'});
      if(!r.ok)throw new Error('O resumo não está disponível para esta sessão.');
      const file=URL.createObjectURL(await r.blob()),link=document.createElement('a');link.href=file;link.download='resumo-do-programa.pdf';link.click();
      setTimeout(()=>URL.revokeObjectURL(file),1000);setError('');
    }catch(e){setError(e.message);}
  }
  return <section><h4>Jornada · {data.name}</h4>
    {team && <IndividualJourneyVisit base={base} path={path}/>}
    {data.showFarol && <p>Método FAROL</p>}
    {!data.started && (data.canWrite?<button disabled={busy} onClick={start}>Iniciar Jornada deste ciclo</button>:<p>Jornada ainda não iniciada.</p>)}
    {task && <><label>Atividade <select value={task.id} onChange={e=>{if(allowJourneyNavigation())setChoice(e.target.value);}}>
      {tasks.map(t=><option key={t.id} value={t.id}>{t.stage} · {t.name}</option>)}</select></label>
      {stage && <details key={stage.name}><summary>Orientações da etapa · {stage.name}</summary>
        {[['Propósito',stage.purpose],['Resultado esperado',stage.outcome],['Fundamento',stage.basis],['Exemplo',stage.example],['Erro a evitar',stage.mistake]].filter(([,value])=>value).map(([label,value])=><p key={label}><strong>{label}</strong> · {value}</p>)}</details>}
      <h4>{task.name}</h4><p>{task.guide}</p><p>Exemplo de evidência · {task.evidence}</p>
      <p>{progress[task.status]}{task.responsible && ' · '+task.responsible}{task.due && ' · prazo '+date(task.due)}</p>
      {task.id==='1.4' && preliminary && <button type="button" id={'journey-preliminary-'+data.id} onClick={()=>{
        setChoice(task.id);
        const target=document.getElementById('preliminary-'+data.id);
        if(target){target.open=true;target.querySelector('summary')?.focus();target.scrollIntoView({block:'center'});}
      }}>Abrir levantamento preliminar</button>}
      {!team && data.canWrite && stage && <Structure key={'structure-'+task.id} stage={{...stage,activities:tasks.filter(t=>t.stage===stage.name)}}
        task={task} revision={data.structureRevision} save={async input=>{
          if(!allowJourneyNavigation())throw new Error('A edição da atividade continua aberta.');
          try{await write('structure',input);setChoice(input.activity);}catch(e){if(e.status===409)refresh();throw e;}
        }}/>}
      {data.canWrite && task.editable && <ActivityForm key={task.id} task={task} current={task} reload={refresh} privateDraft={privateDraft}
        save={async (fields,revision)=>{setChoice(task.id);await privateDraft({action:'publish',revision,fields});refresh();}}/>}
      <JourneyFiles key={'files-'+task.id} access={files} activities={tasks} task={task} editable={data.canWrite && task.editable}
        accessRevision={data.accessRevision} selectTask={id=>{if(allowJourneyNavigation())setChoice(id);}} poll/>
      {!team && data.canWrite && <IndividualPermissions key={'access-'+task.id} base={base} path={path+'/permissions'} task={task} refresh={refresh}/>}
      {task.history.length>0 && <details><summary>Histórico da atividade ({task.history.length})</summary>
        {task.history.map(h=><article key={h.revision}><strong>{progress[h.status]} · revisão {h.revision}</strong>
          <p>{h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>
          {h.responsible && <p>Responsável · {h.responsible}</p>}{h.due && <p>Prazo · {date(h.due)}</p>}
          {h.started && <p>Início · {date(h.started)}</p>}{h.finished && <p>Conclusão · {date(h.finished)}</p>}
          {h.note && <p>{h.note}</p>}</article>)}</details>}</>}
    {data.summary && <details><summary>Resumo do programa emitido em {new Date(data.summary.at).toLocaleDateString('pt-BR')}</summary>
      <p>{data.summary.projection.coordinator} · {data.summary.projection.done} de {data.summary.projection.total} atividades resolvidas na emissão.</p>
      <button onClick={download}>Baixar PDF desta versão</button>
    </details>}{error && <p role="alert">{error}</p>}</section>;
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
