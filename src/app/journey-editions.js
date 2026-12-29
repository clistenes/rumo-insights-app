'use client';

import CyclePicker from './cycle-picker';
import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

const fields={purpose:'Objetivo e orientação',basis:'Fundamentação',example:'Exemplo prático',mistake:'Erro a evitar'};
const kindNames={baseline:'Referência original',educational:'Educacional',normative:'Normativa'};

export function EditionAdmin({base,profile,request=demoRequest}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Conteúdo e versões da Jornada</summary>{open && <EditionEditor request={request} base={base} profile={profile}/>}</details>;
}
function EditionEditor({base,profile,request}){
  const [view,setView]=useState(null);
  const [stage,setStage]=useState(1);
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const path='/commercial/journey-editions';
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(data=>{if(!c.signal.aborted)setView(data);}).catch(e=>{if(!c.signal.aborted)setNotice(e.message);});
    return ()=>c.abort();
  },[base,profile,revision,request]);
  async function publish(e){
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.currentTarget));
    const text=Object.fromEntries(Object.keys(fields).map(key=>[key,f[key]]));
    setBusy(true);
    try{
      await request(base,profile,path,{method:'POST',body:{revision:view.latest,stage,text,kind:f.kind,effective:f.effective,reference:f.reference,reason:f.reason}});
      setNotice('Edição registrada. Os ciclos existentes conservam o texto vigente na sua criação.');setRevision(n=>n+1);
    }catch(err){setNotice(err.message);}finally{setBusy(false);}
  }
  return <>
    <p role="status">{notice}</p>
    {view && <>
      <p>Edição em vigor {view.active} · última publicação {view.latest}</p>
      <label>Etapa da Jornada <select value={stage} onChange={e=>setStage(Number(e.target.value))}>
        {view.stages.map((s,i)=><option key={s.name} value={i+1}>{s.name}</option>)}</select></label>
      <form key={stage+':'+view.latest} onSubmit={publish}>
        {Object.entries(fields).map(([key,label])=><label key={key}>{label}<textarea name={key} required maxLength={4000} defaultValue={view.stages[stage-1][key]}/></label>)}
        <label>Tipo de atualização <select name="kind"><option value="educational">Educacional</option><option value="normative">Normativa</option></select></label>
        <label>Referência <input name="reference" required maxLength={1000}/></label>
        <label>Justificativa <textarea name="reason" maxLength={2000} required/></label>
        <label>Início de vigência <input type="date" name="effective" required/></label>
        <button disabled={busy}>Publicar edição</button>
      </form>
      <details><summary>Histórico das edições</summary>{view.history.map(h=><p key={h.revision}>
        Edição {h.revision} · {kindNames[h.kind]} · {h.stage && 'Etapa '+h.stage+' · '}
        {h.kind!=='baseline' && h.effective+' · '}{h.reference} · {h.reason} {h.author && '· '+h.author}</p>)}</details>
    </>}
  </>;
}

function Changes({changes}){
  return changes.map(h=><details key={h.revision}><summary>Edição {h.revision} · etapa {h.stage} · {kindNames[h.kind]} · {h.effective}</summary>
    <p>{h.reference} · {h.reason}</p>{Object.keys(fields).map(k=><p key={k}><b>{fields[k]}</b> · {h.text[k]}</p>)}
  </details>);
}

export function EditionNotice({data,canAdopt,onAdopt,busy}){
  const [message,setMessage]=useState('');
  return <><p>Edição editorial da Jornada {data.edition}</p>
    {data.updates.length>0 && <details><summary>Atualizações da Jornada ({data.updates.length})</summary>
      <Changes changes={data.updates}/>
      {canAdopt && data.edition<data.activeEdition && <form onSubmit={async e=>{
        e.preventDefault();
        try{await onAdopt({operation:'adopt',from:data.edition,to:data.activeEdition,rationale:e.currentTarget.elements.reason.value});setMessage('Edição aplicada neste ciclo.');}
        catch(err){setMessage(err.message);}
      }}>
        <label>Justificativa para aplicar a edição {data.activeEdition} <textarea name="reason" maxLength={2000} required/></label>
        <button disabled={busy}>Aplicar edição vigente neste ciclo</button>
      </form>}
      <p role="status">{message}</p>
    </details>}
  </>;
}

export function EditionReviews({base,profile,org,request=demoRequest}){
  const [open,setOpen]=useState(false);
  const [rows,setRows]=useState(null);
  const [choice,setChoice]=useState('');
  const [detail,setDetail]=useState(null);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  const [refresh,setRefresh]=useState(0);
  const path='/organizations/'+org+'/edition-reviews';
  const selected=rows?.find(c=>c.id===choice) || rows?.[0];
  useEffect(()=>{
    if(!open)return;
    const c=new AbortController();
    setRows(null);setDetail(null);
    request(base,profile,path+'?view=index',{signal:c.signal}).then(data=>{if(!c.signal.aborted)setRows(data);})
      .catch(e=>{if(!c.signal.aborted){setRows([]);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,path,open,refresh,request]);
  useEffect(()=>{
    if(!open || !selected)return;
    const c=new AbortController();
    setDetail(null);
    request(base,profile,path+'?cycle='+selected.id,{signal:c.signal}).then(([row])=>{
      if(c.signal.aborted)return;
      setDetail(row || false);
    }).catch(e=>{if(!c.signal.aborted){setDetail(false);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,path,open,selected,request]);
  async function review(e,row){
    e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    try{await request(base,profile,`/organizations/${org}/cycles/${row.id}/journey/edition`,{method:'POST',
      body:{operation:'review',from:row.from,to:row.to,...f}});setMessage('Parecer registrado.');setRefresh(n=>n+1);}
    catch(err){setMessage(err.message);}finally{setSaving(false);}
  }
  return <details onToggle={e=>{if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}>
    <summary>Pareceres sobre atualizações da Jornada</summary>
    {open && <><p role="status">{message}</p>
      {rows?.length===0 && !message && <p>Nenhum ciclo com atualização vigente para analisar.</p>}
      {selected && <CyclePicker cycles={rows} label="Ciclo para parecer" value={selected.id} disabled={saving}
        onSelect={id=>{setChoice(id);setDetail(null);setMessage('');}}/>}
      {(!rows || (selected && detail===null)) && <p role="status">Consultando pareceres…</p>}
      {detail===false && <button type="button" onClick={()=>{setMessage('');setRefresh(n=>n+1);}}>Atualizar pareceres</button>}
      {detail && selected?.id===detail.id && <Review key={detail.id} r={detail} review={review} saving={saving}/>}</>}
  </details>;
}

function Review({r,review,saving}){
  return <section><h4>{r.name} · edição {r.from} para {r.to}</h4><Changes changes={r.changes}/>
        {r.review ? <p>Parecer registrado · {r.review==='apply'?'Aplicar a atualização':'Manter a edição do ciclo'}</p> :
          <form onSubmit={e=>review(e,r)}><label>Parecer <select name="decision" required defaultValue=""><option value="">Selecione</option>
            <option value="apply">Aplicar a atualização</option><option value="retain">Manter a edição do ciclo</option></select></label>
            <label>Análise da vigência e da aplicação <textarea required maxLength={2000} name="rationale"/></label><button disabled={saving}>Registrar parecer</button></form>}
  </section>;
}
