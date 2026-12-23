'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import PortabilityReturn from './portability-return';
import {cycleLabels} from './portability-labels';
import {useDeadline} from './use-deadline';
import {request as demoRequest} from './demo-request';

export default function PortabilityPanel({request=demoRequest,base,profile,org,canRestore=true}) {
  const [open,setOpen]=useState(false);
  return <><details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Exportar documentação e histórico</summary>
    {open && <ExportForm request={request} base={base} profile={profile} org={org}/>}
  </details><PortabilityReturn request={request} canRestore={canRestore} base={base} profile={profile} org={org}/></>;
}

function ExportForm({request,base,profile,org}) {
  const path='/organizations/'+org+'/portability';
  const [cycles,setCycles]=useState(null);
  const [all,setAll]=useState(false);
  const [selected,setSelected]=useState([]);
  const [ticket,setTicket]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const prepareButton=useRef(null);
  const downloadButton=useRef(null);
  const expire=useCallback(()=>{
    if(document.activeElement===downloadButton.current)prepareButton.current?.focus();
    setTicket(null);
    setMessage('O prazo do download terminou. Prepare uma nova exportação.');
  },[]);
  useDeadline(!busy && ticket?.expires,expire);
  useEffect(()=>{
    const controller=new AbortController();
    request(base,profile,path,{signal:controller.signal}).then(setCycles).catch(e=>{
      if(!controller.signal.aborted)setMessage(e.message);
    });
    return ()=>controller.abort();
  },[base,profile,path,request]);
  async function issue(e) {
    e.preventDefault();setBusy(true);setMessage('');setTicket(null);
    try {
      setTicket(await request(base,profile,path,{method:'POST',body:{all,cycles:all?[]:selected}}));
    } catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  async function download() {
    setBusy(true);setMessage('');
    try {
      const data=await request(base,profile,path+'/'+ticket.id+'/archive',{binary:true});
      const url=URL.createObjectURL(data);
      const a=document.createElement('a');
      a.download='historico-'+org+'.zip';a.href=url;a.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){
      if(error.status===404){
        setTicket(null);
        setMessage('O pedido está indisponível. Prepare uma nova exportação.');
      }else setMessage(error.message);
    }finally{setBusy(false);}
  }
  const labels=cycleLabels(cycles || []);
  return <>
    {cycles===null && !message && <p>Carregando ciclos…</p>}
    {cycles?.length===0 && <p>A empresa ainda não possui ciclos oficiais.</p>}
    {cycles?.length>0 && <form onSubmit={issue}>
      <fieldset disabled={busy}><legend>Ciclos oficiais</legend>
        <label><input type="checkbox" checked={all} onChange={e=>{setAll(e.target.checked);setTicket(null);setMessage('');}}/> Incluir todos os ciclos</label>
        {!all && cycles.map((c,i)=><label key={c.id} title={c.id}><input type="checkbox" value={c.id} checked={selected.includes(c.id)} onChange={e=>{
          setSelected(e.target.checked?[...selected,c.id]:selected.filter(id=>id!==c.id));setTicket(null);setMessage('');
        }}/> {labels[i]}</label>)}
      </fieldset>
      <button ref={prepareButton} disabled={busy || (!all && !selected.length)}>Preparar exportação</button>
    </form>}
    {ticket && <><p>{ticket.count} ciclo(s). Download disponível até {new Date(ticket.expires).toLocaleTimeString('pt-BR')}.</p>
      <button ref={downloadButton} type="button" disabled={busy} onClick={download}>Baixar histórico em ZIP</button></>}
    {message && <p role="alert">{message}</p>}
  </>;
}
