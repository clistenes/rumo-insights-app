'use client';

import {useEffect,useRef,useState} from 'react';
import {request as demoRequest} from './demo-request';

const labels={requested:'Aguardando atendimento',received:'Recebido pela Rumo',withdrawn:'Retirado'};
export default function CycleRequests({base,profile,org,request=demoRequest}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Pedidos de novo ciclo</summary>
    {open && <Desk request={request} key={org || 'rumo'} base={base} profile={profile} org={org}/>}
  </details>;
}
function Desk({base,profile,org,request}){
  const [data,setData]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
  const pending=useRef('');
  const path=org?'/organizations/'+org+'/cycle-requests':'/commercial/cycle-requests';
  useEffect(()=>{
    const c=new AbortController();
    let seq=0;
    function refresh(){
      const n=++seq;
      request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted && n===seq)setData(v);})
        .catch(e=>{if(!c.signal.aborted && n===seq){setData(null);setMessage(e.message);}});
    }
    refresh();const timer=setInterval(refresh,15000);window.addEventListener('focus',refresh);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[base,profile,path,version,request]);
  async function submit(target,body,label){
    setBusy(true);setMessage('');
    try{await request(base,profile,target,{method:'POST',body});pending.current='';setVersion(v=>v+1);setMessage(label);}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  const rows=org?data?.requests:data;
  return <>{data && org && <form onSubmit={e=>{
    e.preventDefault();const fields=new FormData(e.currentTarget);pending.current ||= crypto.randomUUID();
    submit(path,{id:pending.current,assignment:fields.get('assignment') || null},'Pedido registrado para atendimento comercial.');
  }}>
    {data.assignments.length>0 && <label>Parceira responsável <select name="assignment" required onChange={()=>{pending.current='';}}
      defaultValue={data.assignments.length===1?data.assignments[0].id:''}>
      <option value="">Selecione</option>{data.assignments.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    <button disabled={busy}>Solicitar novo ciclo</button>
  </form>}
    {rows?.length===0 && <p>Nenhum pedido registrado.</p>}
    {!!rows?.length && <ul>{rows.map(row=><li key={row.id}>
      {!org && <strong>{row.partner?'Parceira':'Cliente direta'} · {row.origin}<br/></strong>}
      {labels[row.state]} · {new Date(row.at).toLocaleDateString('pt-BR')}<br/>Protocolo · {row.id}
      {row.state==='requested' && <button disabled={busy} onClick={()=>submit(path+'/'+row.id+(org?'/withdraw':'/receive'),undefined,
        org?'Pedido retirado.':'Recebimento registrado.')}>{org?'Retirar pedido':'Registrar recebimento'}</button>}
    </li>)}</ul>}
    {data && <button type="button" disabled={busy} onClick={()=>setVersion(v=>v+1)}>Atualizar pedidos</button>}
    {message && <p role="status">{message}</p>}</>;
}
