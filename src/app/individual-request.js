'use client';

import {useEffect,useState} from 'react';

export function useRecord(base,path,version=0){
  const [result,setResult]=useState({path:'',data:null,message:''});
  useEffect(()=>{
    if(!path)return;
    let active=true,seq=0;const controller=new AbortController();
    async function load(){
      const current=++seq;
      try{
        const response=await fetch(new URL(path,base),{credentials:'include',cache:'no-store',signal:controller.signal});
        if(!response.ok)throw new Error(response.status===401?'Sua sessão expirou. Entre novamente.':response.status===404?'Este recurso está indisponível para a conta ou o contrato.':'Falha ao consultar a empresa.');
        const data=await response.json();if(active&&current===seq)setResult({path,data,message:''});
      }catch(e){if(active&&current===seq)setResult({path,data:null,message:e.message});}
    }
    load();const timer=setInterval(load,15000);window.addEventListener('focus',load);
    return ()=>{active=false;controller.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[base,path,version]);
  return result.path===path?result:{data:null,message:''};
}

export async function individualJSON(base,path,options={}){
  const archive=options.body instanceof Blob;
  const r=await fetch(new URL(path,base),{method:options.method || 'GET',credentials:'include',cache:'no-store',signal:options.signal,
    ...(options.body && {headers:{'Content-Type':archive?'application/zip':'application/json'},body:archive?options.body:JSON.stringify(options.body)})});
  if(!r.ok){
    const e=new Error((await r.text()).trim() || 'Falha ao consultar ou atualizar o ciclo.');
    e.status=r.status;throw e;
  }
  if(options.binary)return r.blob();
  if(r.status!==204)return r.json();
}

export function individualAPI(base,profile,path,options){
  return individualJSON(base,'/auth'+path,options);
}
