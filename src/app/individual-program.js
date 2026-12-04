'use client';

import {useRef,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import JourneyMail from './journey-mail';
import {individualAPI} from './individual-request';
import ProgramDetails from './program-details';

export default function IndividualProgram({base,path,editable,coordinator,revision,refresh}){
  const [open,setOpen]=useState(false),[notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  async function save(e){
    e.preventDefault();setBusy(true);
    const name=new FormData(e.currentTarget).get('coordinator');
    try{
      await individualJSON(base,path+'/coordinator',{method:'POST',body:{coordinator:name,revision}});
      setNotice('Responsável geral salvo.');
    }catch(e){setNotice(e.message);}finally{setBusy(false);refresh();}
  }
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Resumo do programa</summary>{open && <>
      <p>Responsável geral · {coordinator || 'A definir'}</p>
      {editable && <form key={revision} onSubmit={save}><label>Responsável geral pelo programa
        <input name="coordinator" defaultValue={coordinator || ''} maxLength={200} required/></label><button disabled={busy}>Salvar responsável geral</button></form>}
      {notice && <p role="status">{notice}</p>}
      <Versions base={base} path={path} editable={editable} refresh={refresh}/></>}
  </details>;
}

function Versions({base,path,editable,refresh}){
  const [revision,setRevision]=useState(0),[choice,setChoice]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const {data:list,message}=useRecord(base,path+'/summaries',revision);
  const pending=useRef(null);
  const id=list?.find(v=>v.id===choice)?.id || list?.[0]?.id;
  async function generate(){
    setBusy(true);pending.current ||= crypto.randomUUID();
    try{
      const doc=await individualJSON(base,path+'/summaries',{method:'POST',body:{id:pending.current}});
      pending.current=null;setChoice(doc.id);setRevision(v=>v+1);refresh();setNotice('Versão do resumo emitida.');
    }catch(e){setNotice(e.message);}finally{setBusy(false);}
  }
  return <>{(message || notice) && <p role="status">{message || notice}</p>}
    {editable && <button disabled={busy} onClick={generate}>{id?'Gerar versão atualizada':'Gerar resumo'}</button>}
    {list?.length===0 && <p>Nenhum resumo emitido neste ciclo.</p>}
    {id && <><label>Versão emitida<select value={id} onChange={e=>setChoice(e.target.value)}>
      {list.map(v=><option key={v.id} value={v.id}>{new Date(v.at).toLocaleString('pt-BR')} · {v.author}</option>)}</select></label>
      <Original key={id} base={base} path={path} id={id} editable={editable}/></>}
  </>;
}
function Original({base,path,id,editable}){
  const {data,message}=useRecord(base,path+'/summaries/'+id);
  const [error,setError]=useState('');
  async function download(){
    try{
      const blob=await individualJSON(base,path.replace(/\/journey$/,'/summary/')+id,{binary:true});
      const href=URL.createObjectURL(blob),link=document.createElement('a');link.href=href;link.download='resumo-do-programa.pdf';link.click();
      setTimeout(()=>URL.revokeObjectURL(href),1000);
    }catch(e){setError(e.message);}
  }
  return <>{(message || error) && <p role="status">{message || error}</p>}{data && <><ProgramDetails doc={data}/>
    <button onClick={download}>Baixar PDF desta versão</button>{editable && <JourneyMail base={base} url={path.slice(5)} summary={id} request={individualAPI}/>}</>}</>;
}
