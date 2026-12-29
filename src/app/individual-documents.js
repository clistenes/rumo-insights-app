'use client';

import {useCallback,useRef,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import DocumentSelection from './document-selection';
import DocumentStatus from './document-status';
import InvitationPanel from './invitation-panel';
import PlanPreview from './plan-preview';
import {AEPForm,PathwayForm} from './document-forms';

export default function IndividualDocuments({base,path,editable}){
  const [open,setOpen]=useState(false);
  return <details data-area="fiscal" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Documentos do ciclo</summary>{open && <Documents base={base} path={path} editable={editable}/>}</details>;
}
function Documents({base,path,editable}){
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const {data,message}=useRecord(base,path,version);
  const pending=useRef({});
  const selection=useCallback((route,options)=>individualJSON(base,path+'/selection'+route,options),[base,path]);
  const invites=useCallback((route,options)=>individualJSON(base,path+'/invitations'+route,options),[base,path]);
  async function save(route,body){
    setBusy(true);
    try{
      await individualJSON(base,path+route,{method:'POST',body});
      setNotice('Registro salvo.');return true;
    }catch(e){setNotice(e.message);return false;}finally{setBusy(false);setVersion(v=>v+1);}
  }
  async function generate(kind){
    const revision=data.pathway.revision;
    const key=kind+'-'+revision;
    pending.current[key] ||= crypto.randomUUID();
    if(await save('/'+kind,{id:pending.current[key],pathwayRevision:revision}))delete pending.current[key];
  }
  async function registerEvidence(plan,measure,execution){
    const key=[plan,measure,execution].join('/');
    pending.current[key] ||= crypto.randomUUID();
    if(await save('/evidence',{id:pending.current[key],plan,measure,execution}))delete pending.current[key];
  }
  async function download(doc,file){
    try{
      const blob=await individualJSON(base,path+'/'+doc.id+'/'+encodeURIComponent(file.format),{binary:true});
      const href=URL.createObjectURL(blob),link=document.createElement('a');link.href=href;link.download=file.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(href),1000);
    }catch(e){setNotice(e.message);setVersion(v=>v+1);}
  }
  const current=data?.pathway;
  const source=current?.pathway==='dispensa'?'aep':'inventory';
  return <>{(message || notice) && <p role="status">{message || notice}</p>}{data && <>
    <h4>Enquadramento informado pela empresa</h4>
    <p>{current?(current.pathway==='pgr'?'Com PGR':'Dispensa registrada'):'Pendente de registro'}</p>
    {current?.grounds && <p>{current.grounds}</p>}
    {editable && <PathwayForm key={current?.revision || 0} current={current} busy={busy} save={save}/>}
    {data.history.length>0 && <details><summary>Histórico do enquadramento</summary>{data.history.map(h=><p key={h.revision}>
      Revisão {h.revision} · {h.pathway==='pgr'?'Com PGR':'Dispensa registrada'} · {h.author} · {new Date(h.at).toLocaleString('pt-BR')}{h.grounds && ' · '+h.grounds}</p>)}</details>}
    {editable && current && <><AEPForm key={current.revision} pathway={current} save={save} busy={busy} report={setNotice}/>
      {current.pathway==='pgr' && data.inventoryAvailable && data.documents.some(d=>d.kind==='aep' && d.pathwayRevision===current.revision) &&
        <button disabled={busy} onClick={()=>generate('inventory')}>Gerar anexo do inventário em Word e Excel</button>}
      {data.planAvailable && <>{!data.documents.some(d=>d.kind===source && d.pathwayRevision===current.revision)?
        <p>O extrato aguarda {source==='aep'?'a AEP':'o inventário'} do enquadramento atual.</p>:
        <button disabled={busy} onClick={()=>generate('plan')}>Gerar extrato do Plano em PDF</button>}</>}</>}
    <DocumentSelection access={selection} documents={data.documents} refresh={version} editable={editable}
      invitation={(saved,onConflict,updating)=><InvitationPanel access={invites} selection={saved} onConflict={onConflict} updating={updating} editable={editable}/>}/>
    {data.documents.map(d=><article key={d.id}><h5>{d.title} · versão {d.version}</h5>
      <DocumentStatus kind={d.kind}/>
      <p>{d.author} · {new Date(d.at).toLocaleString('pt-BR')}</p>
      {d.plan && <PlanPreview details={d.plan} busy={busy} registerEvidence={editable && data.evidenceAvailable?(m,e)=>registerEvidence(d.id,m,e):undefined}/>}
      {d.formats?.map(f=><div key={f.format}>
        <button onClick={()=>download(d,f)}>Baixar {f.name}</button>
        <details><summary>Integridade do original</summary><p>{f.size} bytes · SHA-256 <code style={{overflowWrap:'anywhere'}}>{f.sha256}</code></p></details></div>)}</article>)}
  </>}</>;
}
