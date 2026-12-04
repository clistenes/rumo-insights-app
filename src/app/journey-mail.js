'use client';

import {useEffect,useRef,useState} from 'react';
import {request as demoRequest} from './demo-request';

const states={queued:'Na fila',delivered:'Aceito pelo servidor de e-mail',cancelled:'Cancelado após mudança no cadastro ou na autorização'};

export default function JourneyMail({base,profile,url,activity,revision=0,summary,request=demoRequest}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{summary?'Enviar versão revisada ao comitê':'Enviar aviso individual de designação'}</summary>
    {open && <Recipients key={summary || activity+':'+revision} {...{base,profile,url,activity,revision,summary,request}}/>}
  </details>;
}
function Recipients({base,profile,url,activity,revision,summary,request}){
  const [desk,setDesk]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
  const pending=useRef('');
  const path=url+'/mail',query=activity?'?activity='+encodeURIComponent(activity):'';
  useEffect(()=>{
    const c=new AbortController();let seq=0;
    async function load(){
      const current=++seq;
      try{const data=await request(base,profile,path+query,{signal:c.signal});if(!c.signal.aborted&&seq===current)setDesk(data);}
      catch(e){if(!c.signal.aborted&&seq===current){setDesk(null);setMessage(e.message);}}
    }
    load();const timer=setInterval(load,6000);
    return ()=>{c.abort();clearInterval(timer);};
  },[base,profile,path,query,version,request]);
  async function send(e){
    e.preventDefault();const form=e.currentTarget,data=new FormData(form),recipients=data.getAll('person');
    if(!recipients.length){setMessage('Selecione pelo menos uma pessoa.');return;}
    setBusy(true);setMessage('');pending.current ||= crypto.randomUUID();
    try{
      await request(base,profile,path,{method:'POST',body:{id:pending.current,activity,revision,summary,reviewed:data.has('reviewed'),recipients}});
      pending.current='';form.reset();setVersion(v=>v+1);setMessage('Envio registrado. Acompanhe a entrega abaixo.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  const history=desk?.history.filter(row=>!summary || row.summary===summary);
  return <>{request===demoRequest && <p>Os envios deste ambiente chegam à caixa local de testes.</p>}
    {desk?.emailEnabled===false && <p>Os pedidos ficam na fila até a configuração do e-mail desta instalação.</p>}
    {desk?.contacts.length>0 && <form onSubmit={send} onChange={()=>{pending.current='';}}>
      <fieldset disabled={busy}><legend>Destinatários</legend>{desk.contacts.map(p=><label key={p.id}>
        <input type="checkbox" name="person" value={p.id}/>{p.name} · {p.email}</label>)}</fieldset>
      {summary && <label><input type="checkbox" name="reviewed" required disabled={busy}/> Revisei esta versão e autorizo enviar o PDF às pessoas selecionadas.</label>}
      <button disabled={busy}>Enviar {summary?'PDF revisado':'aviso de designação'}</button>
    </form>}
    {desk && !desk.contacts.length && <p>{summary?'Cadastre o e-mail de um contato da empresa.':'Designe uma pessoa com e-mail ou registre como responsável o e-mail de um contato institucional cadastrado.'}</p>}
    {message && <p role="status">{message}</p>}
    {!!history?.length && <ul aria-label="Entregas">{history.map(row=><li key={row.id+row.person}>
      {row.name} · {states[row.state]} · {new Date(row.at).toLocaleString('pt-BR')}{row.state==='queued' && row.attempts>0 && ' · nova tentativa agendada'}</li>)}</ul>}
  </>;
}
