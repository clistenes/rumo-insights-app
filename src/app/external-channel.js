'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

export function ChannelLink({channel}) {
  if(!channel)return null;
  return <p><a href={channel.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{channel.label}</a>
    {' · '+(channel.service==='provider'?'Canal do prestador externo':'Canal externo da empresa')}</p>;
}

export function ChannelDesk({base,profile,org,request=demoRequest}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Canal externo da empresa</summary>
    {open && <Settings request={request} base={base} profile={profile} org={org}/>}
  </details>;
}
function Settings({base,profile,org,request}) {
  const [view,setView]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const path='/organizations/'+org+'/channel';
  useEffect(()=>{
    const c=new AbortController();setView(null);setMessage('');
    request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setView(v);})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,path,request]);
  async function save(e,term){
    e.preventDefault();const f=new FormData(e.currentTarget);
    const body=term?{starts:f.get('starts'),ends:f.get('ends'),reference:f.get('reference'),enabled:f.has('enabled'),revision:view.term?.revision || 0}:
      {label:f.get('label'),service:f.get('service'),url:f.get('url'),enabled:f.has('enabled'),revision:view.channel?.revision || 0,entitlement:view.term.revision};
    setBusy(true);setMessage('');
    try{
      await request(base,profile,path+(term?'/terms':''),{method:'POST',body});
      setView(await request(base,profile,path));setMessage('Alteração registrada.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  const t=view?.term, ch=view?.channel;
  return <>{view && <>
    <p>{t?.available?'Canal previsto na contratação atual.':'Canal fora da contratação vigente.'}</p>
    {view.manager && <form key={'t'+t?.revision} onSubmit={e=>save(e,true)}>
      <label>Referência contratual <input name="reference" defaultValue={t?.reference} required maxLength={200}/></label>
      <label>Início <input name="starts" type="date" defaultValue={t?.starts} required/></label>
      <label>Fim <input name="ends" type="date" defaultValue={t?.ends} required/></label>
      <label><input type="checkbox" name="enabled" defaultChecked={t?.enabled}/> Incluir o canal no contrato</label>
      <button disabled={busy}>Salvar contratação do canal</button></form>}
    {view.owner && t?.available && <form key={'c'+ch?.revision+'-'+t.revision} onSubmit={e=>save(e,false)}>
      <label>Nome exibido <input name="label" defaultValue={ch?.label} maxLength={150} required/></label>
      <label>Serviço <select name="service" defaultValue={ch?.service || 'company'}><option value="company">Canal da empresa</option>
        <option value="provider">Prestador externo contratado</option></select></label>
      <label>Endereço HTTPS <input type="url" name="url" required defaultValue={ch?.url} maxLength={2000}/></label>
      <label><input type="checkbox" name="enabled" defaultChecked={ch?.entitlement===t.revision && ch?.enabled}/> Exibir o link do canal</label>
      <button disabled={busy}>Salvar canal externo</button>
    </form>}
  </>}{message && <p role="status">{message}</p>}</>;
}
