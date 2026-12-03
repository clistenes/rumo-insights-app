'use client';

import JourneyFiles from './journey-files';
import AssignmentForm from './journey-assignment-form';
import PreliminaryRecords from './preliminary-records';
import ActivityForm, {statuses as progress} from './journey-activity-form';
import IndividualInvitations from './individual-invitations';
import {useCallback,useEffect,useState} from 'react';

const states={draft:'Em preparação',scheduled:'Agendada',open:'Aberta',suspended:'Suspensa',expired:'Prazo vencido',closed:'Encerrada'};
const date=value=>value?.split('-').reverse().join('/');
function useRecord(base,path,version=0){
  const [result,setResult]=useState({path:'',data:null,message:''});
  useEffect(()=>{
    let active=true,seq=0;const controller=new AbortController();
    async function load(){
      const current=++seq;
      try{
        const response=await fetch(new URL(path,base),{credentials:'include',cache:'no-store',signal:controller.signal});
        if(!response.ok)throw new Error(response.status===401?'Sua sessão expirou. Entre novamente.':response.status===404?'Este recurso está indisponível para a conta ou o contrato.':'Falha ao consultar a empresa.');
        const data=await response.json();if(active&&current===seq)setResult({path,data,message:''});
      }catch(e){if(active&&current===seq)setResult({path,data:null,message:e.message});}
    }
    load();const timer=setInterval(load,15000);window.addEventListener('focus',load);
    return ()=>{active=false;controller.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[base,path,version]);
  return result.path===path?result:{data:null,message:''};
}

export default function IndividualWorkspace({base,grants}){
  const companies=grants.filter(g=>g.role==='client_admin' || g.role==='journey_member' && !grants.some(a=>a.organization===g.organization && a.role==='client_admin'));
  const [choice,setChoice]=useState('');
  const org=companies.find(g=>g.organization===choice) || companies[0];
  if(!org)return null;
  const team=org.role==='journey_member',title=team?'Jornadas da equipe':'Painel da empresa';
  return <section aria-label={title}><h2>{title}</h2>
    {companies.length>1?<label>Empresa <select value={org.organization} onChange={e=>setChoice(e.target.value)}>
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
    {cycle && <><label>Ciclo do painel <select value={cycle.id} onChange={e=>setChoice(e.target.value)}>
      {data.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      {team?<Journey key={cycle.id} team base={base} path={path+'/'+cycle.id} version={version} refresh={()=>setVersion(v=>v+1)}/>:
        <Cycle key={cycle.id} base={base} path={path+'/'+cycle.id}/>}</>}</>;
}
async function individualJSON(base,path,options={}){
  const r=await fetch(new URL(path,base),{method:options.method || 'GET',credentials:'include',cache:'no-store',signal:options.signal,
    ...(options.body && {headers:{'Content-Type':'application/json'},body:JSON.stringify(options.body)})});
  if(!r.ok){
    const e=new Error((await r.text()).trim() || 'Falha ao consultar ou atualizar o ciclo.');
    e.status=r.status;throw e;
  }
  if(options.binary)return r.blob();
  if(r.status!==204)return r.json();
}

function Cycle({base,path}){
  const preliminary=useCallback(options=>individualJSON(base,path+'/preliminary',options),[base,path]);
  const [version,setVersion]=useState(0);
  const {data,message}=useRecord(base,path,version);
  const [open,setOpen]=useState(false);
  if(!data)return <p role="status">{message || 'Consultando o ciclo…'}</p>;
  const j=data.journey,plan=data.plan;
  return <>{data.journeyAvailable && <section><h3>{!j?'Jornada do ciclo':j.next?'Próxima atividade':'Jornada concluída'}</h3>
    {j?.next && <p>{j.next.name}{j.next.due && ' · prazo '+date(j.next.due)}</p>}
    {j?.assignedToMe && <p>Esta atividade foi atribuída a você.</p>}
    <button aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Fechar Jornada':'Consultar Jornada'}</button>
    {open && <Journey preliminary={data.preliminaryAvailable} base={base} path={path+'/journey'} version={version} refresh={()=>setVersion(v=>v+1)}/>}
  </section>}
    {data.preliminaryAvailable && <PreliminaryRecords access={preliminary} editable={data.canWrite} cycleId={data.id} poll/>}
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
    {data.showFarol && <p>Método FAROL</p>}
    {!data.started && (data.canWrite?<button disabled={busy} onClick={start}>Iniciar Jornada deste ciclo</button>:<p>Jornada ainda não iniciada.</p>)}
    {task && <><label>Atividade <select value={task.id} onChange={e=>setChoice(e.target.value)}>
      {tasks.map(t=><option key={t.id} value={t.id}>{t.stage} · {t.name}</option>)}</select></label>
      <h4>{task.name}</h4><p>{task.guide}</p><p>Exemplo de evidência · {task.evidence}</p>
      <p>{progress[task.status]}{task.responsible && ' · '+task.responsible}{task.due && ' · prazo '+date(task.due)}</p>
      {task.id==='1.4' && preliminary && <button type="button" id={'journey-preliminary-'+data.id} onClick={()=>{
        setChoice(task.id);
        const target=document.getElementById('preliminary-'+data.id);
        if(target){target.open=true;target.querySelector('summary')?.focus();target.scrollIntoView({block:'center'});}
      }}>Abrir levantamento preliminar</button>}
      {data.canWrite && task.editable && <ActivityForm key={task.id} task={task} current={task} reload={refresh}
        save={async fields=>{setChoice(task.id);await write('activities',fields);}}/>}
      <JourneyFiles key={'files-'+task.id} access={files} activities={tasks} task={task} editable={data.canWrite && task.editable}
        accessRevision={data.accessRevision} selectTask={setChoice} poll/>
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
