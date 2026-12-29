'use client';

import {useCallback,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import ParticipationDashboard from './participation-dashboard';

export default function IndividualParticipation({base,grants}){
  const companies=grants.filter(g=>g.role==='client_admin' || g.role==='client_monitor' && !grants.some(a=>a.role==='client_admin' && a.organization===g.organization));
  const [choice,setChoice]=useState(''),[open,setOpen]=useState(false);
  const org=companies.find(g=>g.organization===choice) || companies[0];
  if(!org)return null;
  return <details data-area="ciclo" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Adesão à coleta</summary>
    {open && <>{companies.length>1?<label>Empresa da coleta <select value={org.organization} onChange={e=>setChoice(e.target.value)}>
      {companies.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>:<p>{org.name}</p>}
      <MonitorCycles key={org.organization+org.role} base={base} path={'/auth/organizations/'+org.organization+'/participation'} admin={org.role==='client_admin'}/></>}
  </details>;
}
function MonitorCycles({base,path,admin}){
  const {data,message}=useRecord(base,path);
  const [choice,setChoice]=useState('');
  const cycle=data?.find(c=>c.id===choice) || data?.[0];
  return <>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhum ciclo disponível para acompanhamento.</p>}
    {cycle && <><label>Ciclo acompanhado <select value={cycle.id} onChange={e=>setChoice(e.target.value)}>
      {data.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <MonitorCycle key={cycle.id} base={base} path={path+'/'+cycle.id} admin={admin}/></>}</>;
}
function MonitorCycle({base,path,admin}){
  const access=useCallback((suffix,options)=>individualJSON(base,path+suffix,options),[base,path]);
  const [open,setOpen]=useState(false);
  return <><ParticipationDashboard access={access}/>{admin && <details onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Acesso do RH a este ciclo</summary>{open && <MonitorAccess access={access} base={base} path={path+'/monitors'}/>}</details>}</>;
}
function MonitorAccess({access,base,path}){
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const {data,message}=useRecord(base,path,version);
  async function change(m){
    setBusy(true);setNotice('');
    try{
      await access('/monitors',{method:'POST',body:{accountId:m.id,revoke:m.authorized}});
      setNotice(m.authorized?'Acesso revogado.':'Acesso concedido.');
    }catch(e){setNotice(e.message);}finally{setBusy(false);setVersion(n=>n+1);}
  }
  return <>{data?.length===0 && <p>Nenhuma conta de acompanhamento nesta empresa.</p>}
    {data?.map(m=><p key={m.id}>{m.name} · {m.authorized?'Autorizado':'Sem acesso'} <button disabled={busy}
      aria-label={(m.authorized?'Revogar acesso de ':'Conceder acesso a ')+m.name} onClick={()=>change(m)}>{m.authorized?'Revogar':'Conceder'}</button></p>)}
    {(message || notice) && <p role="status">{message || notice}</p>}</>;
}
