'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

const statuses={
  active:'Acesso ativo',warning:'Pagamento em atraso · aviso',
  read_only:'Pagamento em atraso · consulta disponível',
  signed_only:'Pagamento em atraso · download dos documentos assinados disponível',
  export:'Contrato encerrado · consulta e exportação disponíveis',
  expired:'Prazo de consulta e exportação encerrado'
};
export function ContractNotice({view}) {
  if(!view || view.access==='active')return null;
  const change=view.history[0];
  return <aside><strong>{statuses[view.access]}</strong>
    {view.access==='export' && <p>Último dia para baixar o histórico: {change.through.split('-').reverse().join('/')}.</p>}
    {change?.state==='arrears' && <p>Ocorrência registrada em {change.effective.split('-').reverse().join('/')}.</p>}
  </aside>;
}
export function ContractEditor({base,profile,org,contract,request=demoRequest}) {
  const [view,setView]=useState(null);
  const [state,setState]=useState('arrears');
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const path='/organizations/'+org+'/contract-access';
  useEffect(()=>{
    if(!open)return;
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(setView).catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,path,open,request]);
  async function submit(e) {
    e.preventDefault();
    const form=e.currentTarget, fields=Object.fromEntries(new FormData(form));
    setBusy(true);
    try{
      await request(base,profile,path,{method:'POST',body:{...fields,state,contract,revision:view.revision}});
      setView(await request(base,profile,path));setMessage('Situação contratual registrada.');
    }catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Situação do acesso da empresa</summary>
    {open && view && <><p>{statuses[view.access]}</p>
      <ol>{view.history.filter(h=>h.contract===contract).map(h=><li key={h.revision}>
        {h.effective} · {h.state==='active'?'Reativação':h.state==='arrears'?'Atraso':'Encerramento'} · {h.reason}{h.through && ' · consulta até '+h.through}</li>)}</ol>
      <form onSubmit={submit}>
        <label>Ocorrência <select value={state} onChange={e=>setState(e.target.value)}>
          <option value="arrears">Registrar atraso</option><option value="ended">Encerrar ou ampliar prazo de exportação</option>
          <option value="active">Regularizar ou reativar</option></select></label>
        <label>Data de efeito <input type="date" name="effective" required/></label>
        {state==='ended' && <label>Último dia da extensão contratada, se houver <input type="date" name="through"/></label>}
        <label>Motivo ou referência do aditivo <input name="reason" required maxLength={1000}/></label>
        <button disabled={busy}>Registrar situação</button>
      </form></>}
    {message && <p role="status">{message}</p>}
  </details>;
}

export function SignedDownloads({base,profile,org,request=demoRequest}) {
  const [files,setFiles]=useState(null),[message,setMessage]=useState('');
  const path='/organizations/'+org+'/signed-documents';
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(setFiles).catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,path,request]);
  async function save(f){
    try{
      const blob=await request(base,profile,path+'/'+f.cycle+'/'+f.document+'/'+f.format,{binary:true});
      const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=f.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    }catch(e){setMessage(e.message);}
  }
  return <section><h3>Documentos assinados disponíveis</h3>
    {files?.length===0 && <p>Nenhum documento assinado e liberado para download.</p>}
    {files?.map(f=><p key={f.cycle+f.document+f.format}><button onClick={()=>save(f)}>{f.title} · versão {f.version} · {f.format}</button></p>)}
    {message && <p role="alert">{message}</p>}
  </section>;
}
