'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import DocumentPreview from './document-preview';
import DocumentStatus from './document-status';

function sameSelection(saved,current) {
  return saved?.revision===current.revision && saved.documents.length===current.documents.length &&
    saved.documents.every((doc,i)=>doc.id===current.documents[i].id && doc.download===current.documents[i].download);
}

export default function DocumentSelection({access,documents,refresh,editable,invitation}) {
  const [selection,setSelection]=useState(null);
  const [choices,setChoices]=useState({});
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const [preview,setPreview]=useState([]);
  const dialog=useRef(null);
  const previewButton=useRef(null);
  const summary=useRef(null);
  // A new selection can precede the next cycle listing. A fresh listing
  // takes precedence again, including when a release has been withdrawn.
  const [recent,setRecent]=useState([]);
  useEffect(()=>setRecent([]),[documents]);
  const listed=new Set(documents.map(doc=>doc.id));
  const available=documents.concat(recent.filter(doc=>!listed.has(doc.id)));
  const loadSelection=useCallback((current)=>{
    setSelection(current);
    setRecent(current.documents);
    setChoices(Object.fromEntries(current.documents.map(doc=>[doc.id,doc.download?'download':'read'])));
  },[]);
  const reviewChange=useCallback((current)=>{
    loadSelection(current);
    setMessage('A seleção mudou. Confira as versões e as permissões antes de continuar.');
    if(dialog.current?.open)dialog.current.close('refresh');
    else summary.current?.focus();
  },[loadSelection]);
  useEffect(() => {
    const controller=new AbortController();
    setSelection(null);
    access('',{signal:controller.signal}).then((v) => {
      if (controller.signal.aborted) return;
      loadSelection(v);
    }).catch((e) => {if (!controller.signal.aborted) setMessage(e.message);});
    return () => controller.abort();
  },[access,refresh,reload,loadSelection]);

  const presenting=preview.length>0;
  useEffect(()=>{
    if(!presenting)return;
    const c=new AbortController();let sequence=0;
    async function check(){
      const n=++sequence;
      try{
        const v=await access('',{signal:c.signal});
        if(c.signal.aborted || n!==sequence)return;
        if(!sameSelection(selection,v))reviewChange(v);
        else setPreview(v.documents);
      }catch{if(!c.signal.aborted && n===sequence){dialog.current?.close('refresh');setReload(r=>r+1);}}
    }
    const timer=setInterval(check,15000);window.addEventListener('focus',check);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',check);};
  },[access,presenting,selection,reviewChange]);

  async function checkConflict(){
    try{
      const current=await access('');
      if(!sameSelection(selection,current))reviewChange(current);
    }catch(e){
      setMessage(e.message);
    }
  }

  async function save() {
    setBusy(true);setMessage('');
    let saved=false;
    try {
      const items=available.filter((d) => choices[d.id]).map((d) => ({id:d.id,download:choices[d.id]==='download'}));
      await access('',{method:'POST',body:{revision:selection.revision,items}});
      saved=true;
      const current=await access('');
      if(current.revision!==selection.revision+1 || current.documents.length!==items.length ||
        current.documents.some(doc=>choices[doc.id] !== (doc.download?'download':'read'))){
        reviewChange(current);
        return;
      }
      loadSelection(current);
      setMessage('Seleção salva.');
      summary.current?.focus();
    } catch (e) {
      if(saved){
        setMessage('Seleção salva. Não foi possível conferir a nova revisão.');
        setReload(n=>n+1);
      }else{
        setMessage(e.message);
        if(e.status===409)await checkConflict();
      }
    }
    finally {setBusy(false);}
  }
  async function present() {
    setBusy(true);setMessage('');
    try {
      const v=await access('');
      if(!sameSelection(selection,v)){reviewChange(v);return;}
      if (!v.documents.length) {setMessage('A seleção salva está vazia.');setReload((n) => n+1);return;}
      setPreview(v.documents);dialog.current.returnValue='';dialog.current.showModal();
    } catch(e){setMessage(e.message);}
    finally{setBusy(false);}
  }
  async function exportZip() {
    setBusy(true);setMessage('');
    try{
      const zip=await access('/archive?revision='+selection.revision,{binary:true});
      const href=URL.createObjectURL(zip);const a=document.createElement('a');a.href=href;
      a.download='documentos-r'+selection.revision+'.zip';a.click();setTimeout(() => URL.revokeObjectURL(href),1000);
    }catch(e){setMessage(e.message);if(e.status===409)await checkConflict();}
    finally{setBusy(false);}
  }
  function closePreview(event) {
    setPreview([]);
    const trigger=previewButton.current;
    if(event.currentTarget.returnValue==='refresh' || !trigger || trigger.disabled)summary.current?.focus();
    else trigger.focus();
  }

  return <details><summary ref={summary}>{invitation?'Documentos compartilhados — acesso externo':'Selecionar e apresentar documentos'}</summary>
    <p role="status">{message}</p>
    {selection && <>
      <p>Selecione a versão e o acesso de cada documento. A apresentação e o ZIP usam a seleção salva{selection.revision>0?' (revisão '+selection.revision+')':''}.</p>
      {editable && available.map((d) => <label key={d.id}>{d.title} · versão {d.version}
        <DocumentStatus kind={d.kind}/>
        <span>Arquivos · {(d.formats || []).map((f) => f.name).join(', ')}</span>
        <select disabled={busy} value={choices[d.id]||''} onChange={(e) => setChoices({...choices,[d.id]:e.target.value})}>
          <option value="">Fora da seleção</option><option value="read">Leitura da prévia</option>
          <option value="download">Leitura e download</option>
        </select>
      </label>)}
      {editable && <button disabled={busy} onClick={save}>Salvar seleção</button>}
      <button ref={previewButton} disabled={busy || !selection.documents.length} onClick={present}>Apresentar seleção salva</button>
      <button disabled={busy || !selection.documents.some((d) => d.download)} onClick={exportZip}>Exportar originais em ZIP</button>
      {invitation?.(selection,checkConflict,busy)}
    </>}
    <dialog ref={dialog} onClose={closePreview} aria-label="Apresentação de documentos" style={{maxWidth:'min(48rem,92vw)',maxHeight:'88vh',overflow:'auto'}}>
      <button autoFocus onClick={() => dialog.current.close()}>Fechar apresentação</button>
      {preview.map((doc) => <DocumentPreview key={doc.id} doc={doc}/>)}
    </dialog>
  </details>;
}
