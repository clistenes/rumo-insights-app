'use client';

import { useEffect, useRef, useState } from 'react';


const statuses={active:'Ativo',expired:'Vencido',revoked:'Revogado',superseded:'Seleção substituída'};

export default function InvitationPanel({ access,selection,demo=false,editable=true }) {
  const [invites,setInvites]=useState([]);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const pending=useRef(null);
  useEffect(() => {
    const c=new AbortController();
    access('',{signal:c.signal}).then((v) => {
      if(!c.signal.aborted)setInvites(v);
    }).catch((e) => {if(!c.signal.aborted)setMessage(e.message);});
    const timer=demo?null:setInterval(()=>setRefresh(n=>n+1),15000);
    return () => {c.abort();clearInterval(timer);};
  },[access,selection.revision,demo,refresh]);
  async function invite(e) {
    e.preventDefault();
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
    } catch(err){setMessage(err.message);}
    finally{setBusy(false);}
  }
  async function revoke(id){
    setBusy(true);setMessage('');
    try{
      await access('/'+id+'/revoke',{method:'POST'});
      setRefresh((n) => n+1);setMessage('Convite revogado.');
    }catch(err){setMessage(err.message);}
    finally{setBusy(false);}
  }
  return <details><summary>Convites individuais</summary>
    <p>O convite usa a seleção salva. Salvar uma nova seleção encerra o acesso dos convites anteriores.</p>
    {editable && <form onSubmit={invite}>
      <label>E-mail do visitante<input type="email" name="email" required maxLength={254}/></label>
      <label>Válido até<input type="datetime-local" name="expires" required/></label>
      <button disabled={busy || !selection.documents.length}>{demo?'Enviar convite de demonstração':'Enviar convite'}</button>
    </form>}
    <p role="status">{message}</p>
    {invites.map((v) => <article key={v.id}><strong>{v.email}</strong>
      <p>{statuses[v.status]} · Seleção {v.revision} · Válido até {new Date(v.expires).toLocaleString('pt-BR')}</p>
      {!demo && v.status==='active' && <p>{v.delivery==='delivered'?'Entregue ao servidor de e-mail':v.delivery==='cancelled'?'Envio cancelado':'Aguardando envio'}</p>}
      {editable && v.status==='active' && <button disabled={busy} onClick={() => revoke(v.id)}>Revogar convite</button>}
    </article>)}
  </details>;
}
