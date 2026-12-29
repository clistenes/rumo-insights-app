'use client';

import {PublicHeader} from '../workspace-shell';
import { useCallback, useEffect, useRef, useState } from 'react';
import {useDeadline} from '../use-deadline';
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
  if(path==='code' || path==='verify'){
    let token='';
    if(path==='verify')token=individual ? 'cookie' : (await response.json()).token;
    const inviteExpires=response.headers.get('Rumo-Invite-Expires');
    const expires=response.headers.get('Rumo-Access-Expires');
    const resend=response.headers.get('Rumo-Resend-At');
    return {token,inviteExpires,expires,resend};
  }
  if(response.status===204)return null;
  return binary?response.blob():response.json();
}

export default function VisitorPage(){
  const [fragment,setFragment]=useState(null);
  useEffect(() => {
    const read=()=>setFragment(window.location.hash.slice(1));
    window.addEventListener('hashchange',read);
    read();
    return ()=>window.removeEventListener('hashchange',read);
  },[]);
  const prefix='convite=';
  const individual=fragment?.startsWith(prefix) ?? false;
  const invite=individual?fragment.slice(prefix.length):fragment;
  const available=(individual?individualEnabled:demoEnabled) && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(invite ?? '');
  return <><PublicHeader>Acesso documental</PublicHeader><main className={`public ${styles.page}`}><h1>Documentos compartilhados</h1>
    {available?<VisitorSession key={fragment} invite={invite} individual={individual}/>:
      <p role="status">{fragment!==null && 'Abra o link individual recebido por e-mail.'}</p>}
  </main></>;
}

function clockTime(value){
  return new Date(value).toLocaleTimeString('pt-BR');
}

function canRequestAgain(access){
  return !access?.resend || Date.parse(access.resend)<Date.parse(access.inviteExpires);
}

function VisitorSession({invite,individual}){
  const [access,setAccess]=useState(null);
  const [unavailable,setUnavailable]=useState(false);
  const token=access?.token;
  const hasCode=access && !token && (Boolean(access.expires) || !access.inviteExpires);
  const input=useRef(null);
  const status=useRef(null);
  const sessionTime=useRef(null);
  const listing=useRef(null);
  const transfer=useRef(null);
  const [documents,setDocuments]=useState(null);
  const [code,setCode]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const cancelDownload=useCallback(()=>{
    transfer.current?.controller.abort();
    transfer.current=null;
  },[]);
  const close=useCallback((msg,ended=false) => {
    listing.current?.abort();
    cancelDownload();
    setBusy(false);
    setAccess(null);
    setCode('');
    setDocuments(null);
    setUnavailable(ended);
    setMessage(msg);
    status.current?.focus();
  },[cancelDownload]);
  const expire=useCallback(() => {
    if(access.inviteExpires===access.expires || !access.expires){
      close('O prazo deste convite terminou.',true);
    }else{
      close(token ? 'O prazo da consulta terminou. Solicite outro código.' : 'O código venceu. Solicite outro código.');
    }
  },[access,token,close]);
  const allowResend=useCallback(() => {
    setAccess(current=>current && {...current,resend:null});
    if(!hasCode)setMessage('Solicite um novo código para abrir a pasta.');
  },[hasCode]);
  useDeadline(access?.expires || access?.inviteExpires,expire);
  useDeadline(access?.resend,allowResend);
  useEffect(() => {
    if(token)sessionTime.current?.focus();
    else if(hasCode && (access.resend || !access.inviteExpires))input.current?.focus();
  },[access,hasCode,token]);
  const refresh=useCallback(async (missing=false)=>{
    listing.current?.abort();
    const controller=new AbortController();
    listing.current=controller;
    try{
      const docs=await guestRequest(invite,individual,'documents',{token,signal:controller.signal});
      if(controller.signal.aborted)return;
      const focused=document.activeElement?.closest('[data-document]')?.dataset.document;
      const pending=transfer.current;
      if(pending && !docs.some(doc=>doc.id===pending.id && doc.download &&
        doc.formats.some(f=>f.format===pending.format))){
        cancelDownload();
        setBusy(false);
        missing=true;
      }
      setDocuments(docs);
      if(missing || (focused && !docs.some(doc=>doc.id===focused))){
        setMessage(missing?'O arquivo solicitado está indisponível. A lista foi atualizada.':'A versão em consulta saiu da lista de documentos disponíveis.');
        status.current?.focus();
      }
    }catch(e){if(!controller.signal.aborted)close(e.message);}
  },[token,close,individual,invite,cancelDownload]);
  useEffect(() => {
    if(!token)return;
    const check=()=>refresh();
    check();
    window.addEventListener('focus',check);
    const timer=setInterval(check,30000);
    return () => {
      listing.current?.abort();
      cancelDownload();
      window.removeEventListener('focus',check);
      clearInterval(timer);
    };
  },[token,refresh,cancelDownload]);
  async function requestAccess(action){
    setBusy(true);setMessage('');
    try{
      const body=action==='verify' ? {code} : undefined;
      const result=await guestRequest(invite,individual,action,{method:'POST',body});
      if(!result.expires && !canRequestAgain(result)){
        close('Este convite termina antes do próximo envio de código.',true);
        return;
      }
      setAccess(result);
      setCode('');
      if(action==='code'){
        setMessage(result.resend && !result.expires
          ? 'Aguarde para solicitar outro código.'
          : 'Use o último código recebido no e-mail do convite.');
      }
    }catch(e){
      if(e.status===404)close(e.message,true);
      else setMessage(e.message);
    }finally{setBusy(false);}
  }
  async function leave(){
    cancelDownload();
    setBusy(true);
    try{await guestRequest(invite,individual,'logout',{token,method:'POST'});}
    catch(e){if(e.status!==404){setMessage(e.message);setBusy(false);return;}}
    close('Você saiu da consulta.');
  }
  async function download(doc,f){
    const controller=new AbortController();
    transfer.current={id:doc.id,format:f.format,controller};
    setBusy(true);setMessage('');
    try{
      const blob=await guestRequest(invite,individual,'documents/'+doc.id+'/'+f.format,{token,binary:true,signal:controller.signal});
      if(controller.signal.aborted)return;
      const href=URL.createObjectURL(blob);const a=document.createElement('a');
      a.href=href;a.download=f.name;a.click();setTimeout(() => URL.revokeObjectURL(href),1000);
    }catch(e){
      if(controller.signal.aborted)return;
      if(e.status===404)await refresh(true);
      else setMessage(e.message);
    }finally{
      if(transfer.current?.controller===controller){
        transfer.current=null;
        setBusy(false);
      }
    }
  }
  return <>
    <p role="status" ref={status} tabIndex={-1}>{message}</p>
    {access?.expires && <p ref={sessionTime} tabIndex={-1}>
      {token?'Consulta disponível':'Código válido'} até <time dateTime={access.expires}>{clockTime(access.expires)}</time>.
    </p>}
    {!token && !unavailable && <>
      {canRequestAgain(access) &&
        <button disabled={busy || !!access?.resend} onClick={()=>requestAccess('code')}>
          {access?.resend ? 'Novo código a partir de '+clockTime(access.resend) : access ? 'Solicitar novo código' : 'Receber código por e-mail'}
        </button>}
      {hasCode && <form onSubmit={e=>{e.preventDefault();requestAccess('verify');}}><label>Código de verificação<input ref={input} required autoComplete="one-time-code" autoCapitalize="characters"
        value={code} onChange={(e) => setCode(e.target.value)} /></label><button disabled={busy}>Acessar documentos</button></form>}
    </>}
    {token && <><button onClick={leave}>Sair da consulta</button>
      {documents===null && <p>Carregando documentos…</p>}
      {documents?.length===0 && <p>Nenhuma versão está disponível para este convite.</p>}
      {documents?.map((doc) => <section key={doc.id} data-document={doc.id}><DocumentPreview doc={doc}/>
        {doc.download && doc.formats.map((f) => <button key={f.format} disabled={busy} onClick={() => download(doc,f)}>Baixar {f.name}</button>)}
      </section>)}
    </>}
  </>;
}
