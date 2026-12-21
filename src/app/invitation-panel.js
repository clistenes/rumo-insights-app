'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useDeadline } from './use-deadline';

const statuses={active:'Ativo',expired:'Vencido',revoked:'Revogado',superseded:'Seleção substituída'};

function checkDates(invites) {
  const now=Date.now();
  return invites.map(invite=>{
    if(invite.status==='active' && Date.parse(invite.expires)<=now)return {...invite,status:'expired'};
    return invite;
  });
}

export default function InvitationPanel({ access,selection,onConflict,updating,demo=false,editable=true }) {
  const [open,setOpen]=useState(false);
  const [invites,setInvites]=useState([]);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const pending=useRef(null);
  const panel=useRef(null);
  const update=useCallback((rows)=>{
    const current=checkDates(rows);
    const focused=document.activeElement;
    if(panel.current?.contains(focused) && focused.dataset.invite){
      const row=current.find(item=>item.id===focused.dataset.invite);
      if(row?.status!=='active')focused.closest('article').querySelector('p').focus();
    }
    setInvites(current);
  },[]);
  const expire=useCallback(()=>update(invites),[invites,update]);
  const nextExpiry=invites.reduce((date,invite)=>{
    if(invite.status!=='active')return date;
    return !date || Date.parse(invite.expires)<Date.parse(date) ? invite.expires : date;
  },null);
  useDeadline(open && nextExpiry,expire);
  useEffect(() => {
    if(!open)return;
    const c=new AbortController();
    let sequence=0;
    async function load(){
      const current=++sequence;
      try{
        const rows=await access('',{signal:c.signal});
        if(!c.signal.aborted && sequence===current)update(rows);
      }catch(e){
        if(c.signal.aborted || sequence!==current)return;
        setInvites([]);
        setMessage(e.message);
      }
    }
    load();
    const timer=setInterval(load,15000);
    window.addEventListener('focus',load);
    return () => {c.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[access,selection.revision,open,refresh,update]);
  async function invite(e) {
    e.preventDefault();
    if(updating || busy)return;
    const form=e.currentTarget;
    const fields=new FormData(form);
    const email=fields.get('email').trim();
    const expires=new Date(fields.get('expires')).toISOString();
    const key=JSON.stringify([email,expires,selection.revision]);
    if(pending.current?.key!==key)pending.current={id:crypto.randomUUID(),key};
    setBusy(true);setMessage('');
    try {
      await access('',{method:'POST',body:{id:pending.current.id,email,expires,revision:selection.revision}});
      pending.current=null;form.reset();setRefresh((n) => n+1);setMessage(demo?'Convite enviado à caixa de e-mail local.':'Convite registrado para envio por e-mail.');
    } catch(err){
      setMessage(err.message);
      if(err.status===409)await onConflict();
    }
    finally{setBusy(false);}
  }
  async function revoke(id,button){
    const status=button.closest('article').querySelector('p');
    status.focus();
    setBusy(true);setMessage('');
    try{
      await access('/'+id+'/revoke',{method:'POST'});
      setInvites(rows=>rows.map(row=>row.id===id?{...row,status:'revoked'}:row));
      setRefresh((n) => n+1);setMessage('Convite revogado.');
    }catch(err){setMessage(err.message);}
    finally{setBusy(false);}
  }
  return <details ref={panel} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Convites individuais</summary>
    <p>O convite usa a seleção salva. Salvar uma nova seleção encerra o acesso dos convites anteriores.</p>
    {editable && <form onSubmit={invite}>
      <label>E-mail do visitante<input type="email" name="email" required maxLength={254}/></label>
      <label>Válido até<input type="datetime-local" name="expires" required/></label>
      <button disabled={busy || updating || !selection.documents.length}>{demo?'Enviar convite de demonstração':'Enviar convite'}</button>
    </form>}
    <p role="status">{message}</p>
    {invites.map((v) => <article key={v.id}><strong>{v.email}</strong>
      <p tabIndex={-1}>{statuses[v.status]} · Seleção {v.revision} · Válido até {new Date(v.expires).toLocaleString('pt-BR')}</p>
      {!demo && v.status==='active' && <p>{v.delivery==='delivered'?'Entregue ao servidor de e-mail':v.delivery==='cancelled'?'Envio cancelado':'Aguardando envio'}</p>}
      {editable && v.status==='active' && <button data-invite={v.id} disabled={busy} onClick={e=>revoke(v.id,e.currentTarget)}>Revogar convite</button>}
    </article>)}
  </details>;
}
