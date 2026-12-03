'use client';

import { useCallback, useEffect, useState } from 'react';
import DocumentPreview from '../document-preview';
import styles from './visitor.module.css';

const base=process.env.NEXT_PUBLIC_API_BASE_URL;
const demoEnabled=process.env.NEXT_PUBLIC_RUMO_DEMO==='true';
const individualEnabled=process.env.NEXT_PUBLIC_RUMO_LOGIN==='true';

async function guestRequest(invite,individual,path,{token,method='GET',body,signal,binary}={}) {
  const headers={};
  if(token && !individual)headers.Authorization='Guest '+token;
  if(body)headers['Content-Type']='application/json';
  const prefix=individual?'/auth/guests/'+invite+'/':'/v1/shared/';
  const route=individual || path.startsWith('documents')?path:invite+'/'+path;
  const response=await fetch(new URL(prefix+route,base),{method,headers,signal,credentials:individual?'include':'omit',cache:'no-store',body:body && JSON.stringify(body)});
  if(!response.ok){
    const error=new Error(response.status===404?'Este acesso está indisponível.':(await response.text()).trim());
    error.status=response.status;throw error;
  }
  if(response.status===204)return null;
  return binary?response.blob():response.json();
}

export default function VisitorPage(){
  const [invite,setInvite]=useState('');
  const [individual,setIndividual]=useState(false);
  const [token,setToken]=useState('');
  const [documents,setDocuments]=useState(null);
  const [code,setCode]=useState('');
  const [sent,setSent]=useState(false);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(() => {
    const hash=window.location.hash.slice(1);
    const privateInvite=hash.startsWith('convite=');
    const id=privateInvite?hash.slice(7):hash;
    setIndividual(privateInvite);
    if((privateInvite?individualEnabled:demoEnabled) && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))setInvite(id);
    else setMessage('Abra o link individual recebido por e-mail.');
  },[]);
  const close=useCallback((msg) => {
    setToken('');setCode('');setDocuments(null);setSent(false);setMessage(msg);
  },[]);
  useEffect(() => {
    if(!token)return;
    const controller=new AbortController();
    async function refresh(){
      try{
        const docs=await guestRequest(invite,individual,'documents',{token,signal:controller.signal});
        if(!controller.signal.aborted){setDocuments(docs);setMessage('');}
      }catch(e){if(!controller.signal.aborted)close(e.message);}
    }
    refresh();
    window.addEventListener('focus',refresh);
    const timer=setInterval(refresh,30000);
    return () => {controller.abort();window.removeEventListener('focus',refresh);clearInterval(timer);};
  },[token,close,individual,invite]);
  async function send(){
    setBusy(true);setMessage('');
    try{await guestRequest(invite,individual,'code',{method:'POST'});setSent(true);setMessage('Consulte o código enviado ao e-mail do convite.');}
    catch(e){setMessage(e.message);}
    finally{setBusy(false);}
  }
  async function verify(e){
    e.preventDefault();setBusy(true);setMessage('');
    try{const v=await guestRequest(invite,individual,'verify',{method:'POST',body:{code}});setCode('');setToken(individual?'cookie':v.token);}
    catch(err){setMessage(err.message);}
    finally{setBusy(false);}
  }
  async function leave(){
    if(individual){
      try{await guestRequest(invite,true,'logout',{method:'POST'});}
      catch(e){if(e.status!==404){setMessage(e.message);return;}}
    }
    close('Você saiu da consulta.');
  }
  async function download(doc,f){
    setBusy(true);setMessage('');
    try{
      const blob=await guestRequest(invite,individual,'documents/'+doc.id+'/'+f.format,{token,binary:true});
      const href=URL.createObjectURL(blob);const a=document.createElement('a');
      a.href=href;a.download=f.name;a.click();setTimeout(() => URL.revokeObjectURL(href),1000);
    }catch(e){if(e.status===404)close(e.message);else setMessage(e.message);}
    finally{setBusy(false);}
  }
  return <main className={styles.page}><h1>Documentos compartilhados</h1>
    <p role="status">{message}</p>
    {invite && !token && <><button disabled={busy} onClick={send}>{sent?'Solicitar novo código':'Receber código por e-mail'}</button>
      {sent && <form onSubmit={verify}><label>Código de verificação<input required autoComplete="one-time-code" autoCapitalize="characters"
        value={code} onChange={(e) => setCode(e.target.value)} /></label><button disabled={busy}>Acessar documentos</button></form>}
    </>}
    {token && <><button onClick={leave}>Sair da consulta</button>
      {documents===null && <p>Carregando documentos…</p>}
      {documents?.length===0 && <p>Nenhuma versão está disponível para este convite.</p>}
      {documents?.map((doc) => <section key={doc.id}><DocumentPreview doc={doc}/>
        {doc.download && doc.formats.map((f) => <button key={f.format} disabled={busy} onClick={() => download(doc,f)}>Baixar {f.name}</button>)}
      </section>)}
    </>}
  </main>;
}
