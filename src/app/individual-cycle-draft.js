'use client';

import {useRef,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import PreparationFields,{cycleFields} from './cycle-preparation';

export default function IndividualCycleDraft({base,path,created}){
  const {data}=useRecord(base,path);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const pending=useRef(null);
  async function submit(e){
    e.preventDefault();const form=e.currentTarget;setBusy(true);
    try{
      const body=cycleFields(form,data.sectors);
      const key=JSON.stringify(body);
      if(pending.current?.key!==key)pending.current={key,id:crypto.randomUUID()};
      const {id}=pending.current;
      await individualJSON(base,path,{method:'POST',body:{...body,id}});
      pending.current=null;form.reset();setMessage('Ciclo em preparação. A Jornada já está disponível.');created(id);
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  if(!data)return null;
  return <details><summary>Preparar novo ciclo</summary>
    {data.instruments.length===0?<p>A preparação aguarda a publicação de uma edição do COPSOQ II-Br pela equipe metodológica.</p>:
      <form onSubmit={submit}><label>Edição publicada do instrumento<select name="instrument" required>
        {data.instruments.map(v=><option key={v.id} value={v.id}>{v.version} · {new Date(v.at).toLocaleString('pt-BR')}</option>)}</select></label>
        <PreparationFields sectors={data.sectors}/><button disabled={busy}>Criar ciclo</button></form>}
    {message && <p role="status">{message}</p>}</details>;
}
