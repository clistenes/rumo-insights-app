'use client';

import { useEffect, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';
import { ReportPreview, guardEditorialClose } from './report-panel';

const initial={
  variant:'full',opening:'Apresentamos os riscos identificados, os pontos fortes e as medidas assumidas neste ciclo.',
  next:'',measures:[],
};
export default function FeedbackPanel({ base,profile,path,request=demoRequest,documentsPath=path+'/documents' }){
  const [open,setOpen]=useState(false);
  return <details onToggle={(e) => {if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary onClick={guardEditorialClose}>Devolutiva aos trabalhadores</summary>
    {open && <FeedbackEditor key={path} request={request} documentsPath={documentsPath} base={base} profile={profile} path={path}/>}
  </details>;
}

function FeedbackEditor({ base,profile,path,request,documentsPath }) {
  const [available,setAvailable]=useState([]);
  const [previous,setPrevious]=useState([]);
  const [edit,setEdit]=useState(initial);
  const [dirty,setDirty]=useState(false);
  const [preview,setPreview]=useState(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const pending=useRef(null);
  useEffect(() => {
    const controller=new AbortController();const opts={signal:controller.signal};
    Promise.all([request(base,profile,path+'/feedback',opts),request(base,profile,documentsPath,opts)])
      .then(([choices,view]) => {
        if(controller.signal.aborted)return;
        setAvailable(choices);setPrevious(view.documents.filter((d) => d.kind==='feedback'));
      }).catch((e) => {if(!controller.signal.aborted)setMessage(e.message);});
    return () => controller.abort();
  },[base,profile,path,reload,request,documentsPath]);
  function change(data){setDirty(true);setEdit(data);setPreview(null);pending.current=null;setMessage('');}
  async function prepare(){
    setBusy(true);setMessage('');
    try {setPreview(await request(base,profile,path+'/feedback',{method:'POST',body:{edit}}));}
    catch(e){setMessage(e.message);setPreview(null);setReload((n) => n+1);}
    finally{setBusy(false);}
  }
  async function emit(){
    setBusy(true);setMessage('');
    try{
      pending.current ||= crypto.randomUUID();
      await request(base,profile,path+'/feedback',{method:'POST',body:{edit,id:pending.current,digest:preview.digest}});
      setDirty(false);setPreview(null);pending.current=null;setReload((n) => n+1);setMessage('Versão guardada. Os originais estão disponíveis abaixo.');
    }catch(e){setMessage(e.message);if(e.status===409){pending.current=null;setPreview(null);setReload((n) => n+1);}}
    finally{setBusy(false);}
  }
  async function download(d,f){
    try{
      const file=await request(base,profile,documentsPath+'/'+d.id+'/'+f.format,{binary:true});
      const href=URL.createObjectURL(file);const a=document.createElement('a');a.href=href;a.download=f.name;a.click();
      setTimeout(() => URL.revokeObjectURL(href),1000);
    }catch(e){setMessage(e.message);setReload((n) => n+1);}
  }
  return <section data-editor-pending={dirty || busy ? "true" : undefined}><p role="status">{message}</p>
    <fieldset disabled={busy || profile.canWrite===false}><legend>Redação da devolutiva</legend>
      <label>Formato de comunicação<select value={edit.variant} onChange={(e) => change({...edit,variant:e.target.value})}>
        <option value="full">Completa</option><option value="brief">Resumida</option><option value="text">Comunicado em texto</option>
      </select></label>
      <label>Apresentação<textarea value={edit.opening} maxLength={12000} onChange={(e) => change({...edit,opening:e.target.value})}/></label>
      <fieldset><legend>Medidas assumidas para comunicar</legend>
        {available.length===0 && <p>Nenhuma medida assumida disponível.</p>}
        {available.map((m) => <label key={m.id}><input type="checkbox" checked={edit.measures.includes(m.id)}
          onChange={(e) => change({...edit,measures:e.target.checked?[...edit.measures,m.id]:edit.measures.filter((id) => id!==m.id)})}/>{m.title}</label>)}
      </fieldset>
      <label>Próximos passos<textarea value={edit.next} maxLength={12000} onChange={(e) => change({...edit,next:e.target.value})}/></label>
      <button onClick={prepare}>Conferir prévia</button>
      {preview && <><ReportPreview report={preview.preview}/><button onClick={emit}>Emitir versão conferida</button></>}
    </fieldset>
    {previous.map((doc) => <article key={doc.id}><h5>{doc.title} · versão {doc.version}</h5>
      <button disabled={busy} onClick={() => change({...doc.details.edit,measures:(doc.details.edit.measures||[]).filter((id) => available.some((m) => m.id===id))})}>Usar esta redação em nova versão</button>
      {doc.formats.map((f) => <button key={f.format} onClick={() => download(doc,f)}>Baixar {f.format.toUpperCase()}</button>)}
    </article>)}
  </section>;
}
