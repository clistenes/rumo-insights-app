'use client';

import {useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import {Invitations} from './individual-invitations';

export default function MonitorAccess({base,org,cycle}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Acesso do RH a este ciclo</summary>
    {open && <AccessDesk key={cycle} base={base} org={org} cycle={cycle}/>}
  </details>;
}

function AccessDesk({base,org,cycle}){
  const path='/auth/organizations/'+org+'/participation/'+cycle+'/monitors';
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [invite,setInvite]=useState(false);
  const {data,message}=useRecord(base,path,version);
  async function change(m){
    setBusy(true);setNotice('');
    try{
      await individualJSON(base,path,{method:'POST',body:{accountId:m.id,revoke:m.authorized}});
      setNotice(m.authorized?'Acesso revogado.':'Acesso concedido.');
    }catch(e){setNotice(e.message);}finally{setBusy(false);setVersion(n=>n+1);}
  }
  return <>{data && <>
    <p>O RH acompanha a adesão e, após cada liberação, consulta os resultados agregados e baixa os relatórios assinados.</p>
    {data.map(m=><p key={m.id}>{m.name} · {m.authorized?'Autorizado':'Sem acesso'} <button disabled={busy}
      aria-label={(m.authorized?'Revogar acesso de ':'Conceder acesso a ')+m.name} onClick={()=>change(m)}>{m.authorized?'Revogar':'Conceder'}</button></p>)}
    <details onToggle={e=>{if(e.target===e.currentTarget)setInvite(e.currentTarget.open);}}>
      <summary>Convidar uma pessoa do RH</summary>
      {invite && <Invitations base={base} org={org} monitorCycle={cycle}/>}
    </details>
  </>}{(message || notice) && <p role="status">{message || notice}</p>}</>;
}
