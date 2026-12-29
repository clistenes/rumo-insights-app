'use client';

import CyclePicker from './cycle-picker';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import PortabilityReturn from './portability-return';
import {cycleLabels} from './portability-labels.mjs';
import {useDeadline} from './use-deadline';
import {usePortabilityDownload} from './use-portability-download';
import {request as demoRequest} from './demo-request';
import styles from './portability.module.css';

export default function PortabilityPanel({request=demoRequest,base,profile,org,canRestore=true}) {
  const [open,setOpen]=useState(false);
  return <><details className={styles.panel} onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Exportar documentação e histórico</summary>
    {open && <ExportForm key={org} request={request} base={base} profile={profile} org={org}/>}
  </details><PortabilityReturn request={request} canRestore={canRestore} base={base} profile={profile} org={org}/></>;
}

function ExportForm({request,base,profile,org}) {
  const path='/organizations/'+org+'/portability';
  const [cycles,setCycles]=useState(null);
  const [all,setAll]=useState(false);
  const [selected,setSelected]=useState([]);
  const [ticket,setTicket]=useState(null);
  const [issuing,setIssuing]=useState(false);
  const {download,downloading}=usePortabilityDownload(request,base,profile);
  const busy=issuing || downloading;
  const [message,setMessage]=useState('');
  const prepareButton=useRef(null);
  const downloadButton=useRef(null);
  const returnToPrepare=useRef(false);
  useEffect(()=>{
    if(busy || !returnToPrepare.current)return;
    returnToPrepare.current=false;
    if(document.activeElement===document.body)prepareButton.current?.focus();
  },[busy,ticket]);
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
    e.preventDefault();setIssuing(true);setMessage('');setTicket(null);
    try {
      setTicket(await request(base,profile,path,{method:'POST',body:{all,cycles:all?[]:selected}}));
    } catch(error){setMessage(error.message);}finally{setIssuing(false);}
  }
  async function downloadArchive(event) {
    const focused=document.activeElement===event.currentTarget;
    setMessage('');
    try {
      await download(event.currentTarget,path+'/'+ticket.id+'/archive','historico-'+org+'.zip');
    }catch(error){
      if(error.status===404){
        returnToPrepare.current=focused;
        setTicket(null);
        setMessage('O pedido está indisponível. Prepare uma nova exportação.');
      }else setMessage(error.message);
    }
  }
  const options=useMemo(()=>{
    const labels=cycleLabels(cycles || []);
    return cycles?.map((c,i)=>({...c,displayLabel:labels[i]}));
  },[cycles]);
  return <>
    {cycles===null && !message && <p>Carregando ciclos…</p>}
    {cycles?.length===0 && <p>A empresa ainda não possui ciclos oficiais.</p>}
    {cycles?.length>0 && <form onSubmit={issue}>
      <fieldset disabled={busy}><legend>Ciclos oficiais</legend>
        <label><input type="checkbox" checked={all} onChange={e=>{setAll(e.target.checked);setTicket(null);setMessage('');}}/> Incluir todos os ciclos</label>
        {!all && <CyclePicker checkboxes cycles={options} value={selected} onSelect={ids=>{
          setSelected(ids);setTicket(null);setMessage('');
        }}/>}
      </fieldset>
      <button ref={prepareButton} disabled={busy || (!all && !selected.length)}>Preparar exportação</button>
    </form>}
    {ticket && <><p>{ticket.count} ciclo(s). Download disponível até {new Date(ticket.expires).toLocaleTimeString('pt-BR')}.</p>
      <button ref={downloadButton} type="button" disabled={busy} onClick={downloadArchive}>Baixar histórico em ZIP</button></>}
    {message && <p role="alert">{message}</p>}
  </>;
}
