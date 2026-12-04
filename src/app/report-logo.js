'use client';

import {useState,useEffect} from 'react';
import {request as demoRequest} from './demo-request';

export default function ReportLogo({base,profile,org,request=demoRequest}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Logomarca nos relatórios</summary>
    {open && <LogoForm request={request} key={org} base={base} profile={profile} path={'/organizations/'+org+'/report-logo'}/>}
  </details>;
}
function LogoForm({base,profile,path,request}){
  const [view,setView]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setView(v);})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,path,request]);
  async function save(file){
    if(file && (!file.size || file.size>524288)){setMessage('Escolha um PNG de até 512 KiB.');return;}
    setBusy(true);setMessage('');
    try{
      const image=file?await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.onerror=()=>reject(new Error('Falha ao ler a imagem.'));
        reader.readAsDataURL(file);
      }):null;
      await request(base,profile,path,{method:'POST',body:{revision:view.revision,image,remove:!file}});
      setView(await request(base,profile,path));setMessage('Marca atualizada para as próximas redações.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <>{view && <form key={view.revision} onSubmit={e=>{e.preventDefault();save(e.currentTarget.elements.logo.files[0]);}}>
    {view.image && <img alt="Logomarca cadastrada" src={'data:image/png;base64,'+view.image.replace(/\s/g,'')} style={{maxWidth:'10rem',maxHeight:'4rem'}}/>}
    <label>Arquivo PNG de até 512 KiB <input type="file" name="logo" accept="image/png" required/></label>
    <button disabled={busy}>Salvar logomarca</button>
    {view.image && <button type="button" disabled={busy} onClick={()=>save(null)}>Remover logomarca</button>}
  </form>}{message && <p role="status">{message}</p>}</>;
}
