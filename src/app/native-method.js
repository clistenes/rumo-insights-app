'use client';

import {useEffect,useRef,useState} from 'react';

export default function NativeMethod({access,roles,readFile}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Revisão do COPSOQ II-Br da plataforma</summary>{open && <Editions access={access} roles={roles} readFile={readFile}/>}</details>;
}
function Editions({access,roles,readFile}){
  const [data,setData]=useState(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const pending=useRef(null);
  useEffect(()=>{
    const c=new AbortController();let attempt=0;
    async function load(){const current=++attempt;try{
      const result=await access('/copsoq',{signal:c.signal});
      if(!c.signal.aborted && current===attempt)setData(result);
    }catch(e){if(!c.signal.aborted && current===attempt){setData(null);setNotice(e.message);}}}
    load();window.addEventListener('focus',load);const timer=setInterval(load,30000);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[access,revision]);
  async function original(route,name){
    try{
      const file=await access('/copsoq'+route,{binary:true});
      const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){setNotice(e.message);}
  }
  async function save(e,edition,operation){
    e.preventDefault();const form=e.currentTarget,fields=new FormData(form);
    const digest=edition?.digest || data.digest;
    const body={digest};
    setBusy(true);setNotice('');
    try{
      if(operation!=='publish')body.file=await readFile(fields.get('file'));
      if(operation==='submit'){
        body.rights=fields.get('rights');
        const key=JSON.stringify([digest,body.rights,body.file]);
        if(pending.current?.key!==key)pending.current={key,id:crypto.randomUUID()};
        body.id=pending.current.id;
      }
      if(operation==='review')body.note=fields.get('note');
      await access('/copsoq'+(edition?'/'+edition.id+'/'+operation:''),{method:'POST',body});
      if(operation==='submit')pending.current=null;
      form.reset();setRevision(n=>n+1);setNotice('Registro salvo.');
    }catch(err){setNotice(err.message);}finally{setBusy(false);}
  }
  return <>{notice && <p role="status">{notice}</p>}{data && <>
    <p>{data.version} · <button onClick={()=>original('/package','copsoq-v8112.zip')}>Baixar pacote para conferência</button></p>
    <details><summary>Conteúdo e integridade do pacote</summary><p>O arquivo reúne questionário, escalas, regras de cálculo, proteções de divulgação e casos de teste.</p>
      <p>SHA-256 · <code style={{overflowWrap:'anywhere'}}>{data.digest}</code></p></details>
    {roles.edit && <form onSubmit={e=>save(e,null,'submit')}>
      <label>Direitos de uso e referência<textarea name="rights" required maxLength={2000}/></label>
      <label>Manual técnico de referência<input type="file" name="file" required/></label>
      <button disabled={busy}>Submeter edição para revisão</button></form>}
    {data.editions.map(v=><article key={v.id}><h5>{v.published?'Publicada':v.reviewed?'Revisada':'Aguardando revisão independente'} · {new Date(v.at).toLocaleString('pt-BR')}</h5>
      <p>{v.author} · {v.rights}</p>
      <button onClick={()=>original('/'+v.id+'/files/package','copsoq-v8112.zip')}>Baixar pacote desta edição</button>
      <button onClick={()=>original('/'+v.id+'/files/manual',v.manual)}>Baixar {v.manual}</button>
      {v.reviewed && <><p>{v.reviewer} · {new Date(v.reviewed).toLocaleString('pt-BR')} · {v.note}</p>
        <button onClick={()=>original('/'+v.id+'/files/evidence',v.evidence)}>Baixar evidência da revisão</button></>}
      {v.published && <p>{v.publisher} · Publicação em {new Date(v.publishedAt).toLocaleString('pt-BR')}</p>}
      {!v.reviewed && v.canReview && v.digest===data.digest && <form onSubmit={e=>save(e,v,'review')}>
        <label>Parecer sobre o método e os gabaritos<textarea name="note" required maxLength={2000}/></label>
        <label>Evidência da conferência independente<input type="file" name="file" required/></label>
        <button disabled={busy}>Registrar parecer favorável</button></form>}
      {v.reviewed && !v.published && roles.edit && v.digest===data.digest && <form onSubmit={e=>save(e,v,'publish')}>
        <button disabled={busy}>Publicar esta versão do COPSOQ II-Br</button></form>}
    </article>)}
  </>}</>;
}
