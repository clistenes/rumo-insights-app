'use client';

import {useState,useEffect} from 'react';
import {request} from './demo-request';

const status={pending:'Em análise',declined:'Recusado',cancelled:'Cancelado',completed:'Transferência concluída'};
async function readAttachment(file) {
  if(!file?.size || file.size>4194304)throw new Error('Selecione o original da autorização com até 4 MiB.');
  const data=await new Promise((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file);
  });
  return {name:file.name,data};
}

export default function TransferPanel({base,profile,org}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{org?'Transferência da empresa':'Pedidos de transferência recebidos'}</summary>
    {open && <Transfers base={base} profile={profile} org={org}/>}
  </details>;
}
function Transfers({base,profile,org}) {
  const path=org?'/organizations/'+org+'/transfers':'/portfolio/transfers';
  const [view,setView]=useState(null),[version,setVersion]=useState(0);
  const [destination,setDestination]=useState('direct');
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setView(v);})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,path,version]);
  async function perform(task) {
    setMessage('');setBusy(true);
    try{await task();setVersion(n=>n+1);}catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function submit(e) {
    e.preventDefault();
    const form=e.currentTarget;
    const f=new FormData(form);
    await perform(async()=>{
      const file=await readAttachment(f.get('authorization'));
      const body={id:crypto.randomUUID(),previous:view.current.map(c=>c.id),basis:f.get('basis'),file};
      if(destination==='partner'){body.destination=f.get('partner').trim();body.whiteLabel=f.has('whiteLabel');}
      await request(base,profile,path,{method:'POST',body});form.reset();
    });
  }
  async function original(t) {
    await perform(async()=>{
      const data=await request(base,profile,'/portfolio/transfers/'+t.id+'/authorization',{binary:true});
      const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=t.file;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    });
  }
  function decide(e,t) {
    e.preventDefault();const d=new FormData(e.currentTarget);
    perform(()=>request(base,profile,'/portfolio/transfers/'+t.id+'/decision',{
      method:'POST',body:{decision:org?'cancelled':d.get('decision'),reason:d.get('reason')}
    }));
  }
  const rows=(org?view?.requests:view)||[];
  return <>
    {org && view && <><p>Carteira atual · {view.current.map(c=>c.name).join(', ') || 'Contratação direta'}</p>
      {!rows.some(t=>t.status==='pending') && <form onSubmit={submit}>
        <label>Destino do pedido <select value={destination} onChange={e=>setDestination(e.target.value)}>
          <option value="direct">Contratação direta com a Rumo</option><option value="partner">Consultoria parceira</option></select></label>
        {destination==='partner' && <><label>Identificador fornecido pela parceira <input name="partner" required maxLength={36}/></label>
          <label><input name="whiteLabel" type="checkbox"/> Marca própria da parceira</label></>}
        <label>Fundamento e referência contratual <textarea name="basis" required maxLength={2000}/></label>
        <label>Original da autorização da empresa <input type="file" name="authorization" required/></label>
        <button disabled={busy}>Solicitar transferência</button>
      </form>}</>}
    {view && !rows.length && <p>Nenhum pedido registrado.</p>}
    {rows.map(t=><details key={t.id}><summary>{org?t.destinationName:t.company} · {status[t.status]}</summary>
      <p>{t.basis}</p>{t.reason && <p>{t.reason}</p>}
      <button type="button" disabled={busy} onClick={()=>original(t)}>Baixar autorização original</button>
      {t.status==='pending' && <form onSubmit={e=>decide(e,t)}>
        {!org && <label>Decisão após conferir a autorização <select name="decision" required defaultValue="">
          <option value="">Selecione</option><option value="completed">Aceitar e efetivar a transferência</option>
          <option value="declined">Recusar pedido</option></select></label>}
        <label>{org?'Motivo do cancelamento':'Fundamento da decisão'} <textarea name="reason" required maxLength={2000}/></label>
        <button disabled={busy}>{org?'Cancelar pedido':'Registrar decisão'}</button>
      </form>}
    </details>)}
    {message && <p role="alert">{message}</p>}
  </>;
}
