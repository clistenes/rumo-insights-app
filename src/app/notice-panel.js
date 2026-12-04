'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

const cadence={event:'Conforme o evento',daily:'Diária',weekly:'Semanal',monthly:'Mensal'};

export default function NoticePanel({base,profile,org,label,request=demoRequest,manage=profile?.mode==='client'}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{label || 'Notificações'}</summary>
    {open && <Settings request={request} manage={manage} base={base} profile={profile} org={org}/>}
  </details>;
}

function Settings({base,profile,org,request,manage}) {
  const path=org?'/organizations/'+org+'/notifications':'/me/notifications';
  const [view,setView]=useState(null),[inbox,setInbox]=useState([]);
  const [message,setMessage]=useState(''),[version,setVersion]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    const settings=manage?request(base,profile,path,{signal:c.signal}):Promise.resolve(null);
    Promise.all([settings,request(base,profile,path+'/inbox',{signal:c.signal})]).then(([v,items])=>{
      if(!c.signal.aborted){setView(v);setInbox(items);}
    }).catch(e=>{if(!c.signal.aborted){setView(null);setInbox([]);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,path,version,request,manage]);
  async function save(rule,values){
    try{
      await request(base,profile,path+'/'+rule.code,{method:'POST',body:{...values,revision:rule.revision}});
      setMessage('Preferência salva para '+rule.label+'.');setVersion(n=>n+1);
    }catch(e){setMessage(e.message);setVersion(n=>n+1);}
  }
  return <>
    <h4>Avisos recebidos</h4>
    {inbox.length===0?<p>Nenhum aviso disponível.</p>:<ul>{inbox.map(n=><li key={n.id}>
      <strong>{n.label}</strong> · {new Date(n.at).toLocaleDateString('pt-BR')}<br/>{n.message}</li>)}</ul>}
    <button type="button" onClick={()=>setVersion(n=>n+1)}>Atualizar avisos</button>
    {view && <><h4>Destinatários e frequência</h4>{view.rules.map(rule=>
      <NoticeRule key={rule.code+'-'+rule.revision} rule={rule} people={view.people} save={save}/>)}</>}
    {message && <p role="status">{message}</p>}
  </>;
}
function NoticeRule({rule,people,save}) {
  const [busy,setBusy]=useState(false);
  async function submit(e){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    setBusy(true);
    try{await save(rule,{recipients:f.getAll('person'),internal:rule.essential || f.has('internal'),
      email:f.has('email'),cadence:rule.essential?'event':f.get('cadence')});}finally{setBusy(false);}
  }
  return <details><summary>{rule.label}</summary><form onSubmit={submit}>
    {rule.essential?<p>O aviso prioritário interno é entregue conforme o evento.</p>:<label>Frequência <select name="cadence" defaultValue={rule.cadence}>
      {Object.entries(cadence).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
    <label><input type="checkbox" name="internal" defaultChecked={rule.internal} disabled={rule.essential}/> Aviso interno</label>
    <label><input type="checkbox" name="email" defaultChecked={rule.email}/> E-mail</label>
    <fieldset><legend>Destinatários da empresa</legend>{people.map(p=><label key={p.id}>
      <input type="checkbox" name="person" value={p.id} defaultChecked={rule.recipients.includes(p.id)}/>
      {p.name}{!p.account && ' (sem conta)'}{!p.hasEmail && ' · sem e-mail'}</label>)}</fieldset>
    <button disabled={busy}>Salvar preferência</button>
  </form></details>;
}
