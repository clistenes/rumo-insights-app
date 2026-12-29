'use client';

import {useEffect,useRef,useState} from 'react';
import CompanyMembers from './company-members';

const roles={client_admin:'Administração da cliente',client_monitor:'Acompanhamento da coleta',journey_member:'Equipe da Jornada',plan_member:'Equipe do plano'};
const states={pending:'Aguardando aceite',accepted:'Aceito',revoked:'Revogado',expired:'Expirado'};

export default function IndividualInvitations({base,org}){
  const [open,setOpen]=useState(false);
  return <><CompanyMembers key={org} base={base} org={org} roles={roles}/>
    <details data-area="acessos" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Convidar pessoas para a empresa</summary>{open && <Invitations key={org} base={base} org={org}/>}
    </details></>;
}
export function Invitations({base,org,monitorCycle}){
  const [desk,setDesk]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
  const pending=useRef('');
  const path=new URL('/auth/organizations/'+org+'/invitations',base).href;
  useEffect(()=>{
    const c=new AbortController();let seq=0;
    async function load(){
      const current=++seq;
      try{
        const r=await fetch(path,{credentials:'include',cache:'no-store',signal:c.signal});
        if(!r.ok)throw new Error('Não foi possível consultar os convites desta empresa.');
        const data=await r.json();if(!c.signal.aborted && current===seq)setDesk(data);
      }catch(e){if(!c.signal.aborted && current===seq){setDesk(null);setMessage(e.message);}}
    }
    load();const timer=setInterval(load,15000);
    return ()=>{c.abort();clearInterval(timer);};
  },[path,version]);
  async function send(e){
    e.preventDefault();const form=e.currentTarget,f=new FormData(form);
    pending.current ||= crypto.randomUUID();setBusy(true);
    try{
      const r=await fetch(path,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:pending.current,name:f.get('name'),email:f.get('email'),role:monitorCycle?'client_monitor':f.get('role'),monitorCycle})});
      if(!r.ok)throw new Error((await r.text()).trim());
      pending.current='';form.reset();setVersion(v=>v+1);setMessage('Convite registrado.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function revoke(id){
    setBusy(true);
    try{
      const r=await fetch(path+'/'+id+'/revoke',{method:'POST',credentials:'include'});
      if(!r.ok)throw new Error((await r.text()).trim());
      setVersion(v=>v+1);setMessage('Convite revogado.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <>{desk && <><form onSubmit={send} onChange={()=>{pending.current='';}}>
    <label>Nome da pessoa <input name="name" required maxLength={150}/></label>
    <label>E-mail individual <input name="email" type="email" required maxLength={254}/></label>
    {monitorCycle?<p>O aceite do convite concede ao RH acesso de acompanhamento a este ciclo.</p>:
      <label>Acesso concedido no aceite <select name="role" defaultValue="" required><option value="">Selecione</option>
        {Object.entries(roles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
    <button disabled={busy}>{monitorCycle?'Convidar para acompanhar este ciclo':'Criar convite individual'}</button>
  </form>
    {desk.invitations.filter(i=>!monitorCycle || i.monitorCycle===monitorCycle).map(i=><details key={i.id}><summary>{i.name} · {states[i.state]}</summary>
      <p>{i.email} · {roles[i.role]} · validade {new Date(i.expires).toLocaleString('pt-BR')}</p>
      {i.monitorCycle && <p>Ciclo de acompanhamento · {i.cycleName} · {i.monitorCycle.slice(0,8)}</p>}
      {i.state==='pending' && <><p>{!i.usable?'Condições de acesso alteradas.':i.delivery==='delivered'?'E-mail entregue ao servidor de envio.':
        i.delivery==='cancelled'?'Envio por e-mail cancelado.':desk.emailEnabled?'E-mail na fila de envio.':'Envio por e-mail ainda não configurado nesta instalação.'}</p>
        {i.usable && <label>Link do convite <input readOnly value={window.location.origin+'/#convite='+i.id} onFocus={e=>e.target.select()}/></label>}
        <button disabled={busy} onClick={()=>revoke(i.id)}>Revogar convite</button></>}
    </details>)}</>}{message && <p role="status">{message}</p>}</>;
}
