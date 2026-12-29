'use client';

import {useEffect,useRef,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';
import {overlapInPeriodAndSectors} from './cycle-overlap.mjs';
import PreparationFields,{cycleFields} from './cycle-preparation';

export default function IndividualCycleDraft({base,path,created,selectedID,version}){
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const update=()=>setRefresh(v=>v+1);
    window.addEventListener('rumo-company-changed',update);
    return ()=>window.removeEventListener('rumo-company-changed',update);
  },[]);
  const {data}=useRecord(base,path,version+'-'+refresh);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const pending=useRef(null);
  const [prospective,setProspective]=useState(null);
  function readWindow(form){
    const fields=new FormData(form),deadline=fields.get('deadline');
    setProspective(deadline?{start:new Date().toISOString(),deadline,sectors:data.sectors.filter(s=>Number(fields.get(s.id))>0).map(s=>s.id)}:null);
  }
  async function submit(e){
    e.preventDefault();const form=e.currentTarget;setBusy(true);
    try{
      const body=cycleFields(form,data.sectors);
      const key=JSON.stringify(body);
      if(pending.current?.key!==key)pending.current={key,id:crypto.randomUUID()};
      const {id}=pending.current;
      await individualJSON(base,path,{method:'POST',body:{...body,id}});
      pending.current=null;form.reset();setProspective(null);setMessage('Ciclo em preparação. A Jornada já está disponível.');created(id);
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  if(!data)return null;
  const cycles=data.activeCycles || [];
  const selected=cycles.find(c=>c.id===selectedID);
  return <><OverlapNotice cycle={selected} cycles={cycles} saved/><details data-area="ciclo"><summary>Preparar novo ciclo</summary>
    {data.instruments.length===0?<p>A preparação aguarda a publicação de uma edição do COPSOQ II-Br pela equipe metodológica.</p>:
      <form onSubmit={submit} onChange={e=>readWindow(e.currentTarget)}><label>Edição publicada do instrumento<select name="instrument" required>
        {data.instruments.map(v=><option key={v.id} value={v.id}>{v.version} · {new Date(v.at).toLocaleString('pt-BR')}</option>)}</select></label>
        <PreparationFields sectors={data.sectors} defaults={data.companyDefaults}/><OverlapNotice cycle={prospective} cycles={cycles}/><button disabled={busy}>Criar ciclo</button></form>}
    {message && <p role="status">{message}</p>}</details></>;
}

function OverlapNotice({cycle,cycles,saved}){
  if(!cycle)return null;
  const matches=cycles.filter(other=>other.id!==cycle.id && overlapInPeriodAndSectors(cycle,other));
  if(!matches.length)return null;
  return <p role="status">{saved?'O ciclo selecionado':'O novo ciclo'} compartilha período e abrangência com {matches.map(c=>c.name).join(', ')}. Confira os setores e a população elegível.</p>;
}
