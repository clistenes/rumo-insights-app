'use client';

import { useEffect, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';

const outcomes={effective:'Eficaz',partial:'Parcialmente eficaz',ineffective:'Ineficaz',insufficient:'Evidências insuficientes'};
const date=(s) => s.split('-').reverse().join('/');

export default function MonitoringPanel({ request=demoRequest,base,profile,org,label }){
  const [open,setOpen]=useState(false);
  return <details onToggle={(e) => {if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{label || 'Monitoramento e eficácia das medidas'}</summary>
    {open && <Monitoring request={request} base={base} profile={profile} path={'/organizations/'+org+'/monitoring'}/>}
  </details>;
}

function Monitoring({ request,base,profile,path }){
  const [view,setView]=useState(null);
  const [selected,setSelected]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(() => {
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then((v) => {if(!c.signal.aborted)setView(v);})
      .catch((e) => {if(!c.signal.aborted){setView(null);setMessage(e.message);}});
    return () => c.abort();
  },[base,profile,path,revision,request]);
  const m=view?.measures.find((m) => m.id===selected);
  async function save(op,body){
    setBusy(true);setMessage('');
    try{
      await request(base,profile,path+'/'+m.id+'/'+op,{method:'POST',body});
      setRevision((n) => n+1);setMessage('Registro salvo no histórico da medida.');return true;
    }catch(e){setMessage(e.message);if(e.status===409)setRevision((n) => n+1);return false;}
    finally{setBusy(false);}
  }
  async function download(o){
    try{
      const file=await request(base,profile,path+'/'+m.id+'/evidence/'+o.id,{binary:true});
      const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=o.evidence;a.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
    }catch(e){setMessage(e.message);}
  }
  return <section><p role="status">{message}</p>
    {view && <label>Medida acompanhada<select disabled={busy} value={selected} onChange={(e) => {setSelected(e.target.value);setMessage('');}}>
      <option value="">Selecione a medida</option>{view.measures.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
    </select></label>}
    {m && <MeasureMonitoring key={m.id} m={m} view={view} busy={busy} save={save} download={download} setMessage={setMessage}/>}
  </section>;
}

function MeasureMonitoring({ m,view,busy,save,download,setMessage }){
  const [cycle,setCycle]=useState(m.cycles.at(-1).id);
  const target=m.targets[0];
  const cycleName=(id) => m.cycles.find((c) => c.id===id)?.name;
  const attempt=useRef(null);
  async function observe(e){
    e.preventDefault();
    const form=e.currentTarget;const fields=new FormData(form);const file=fields.get('file');
    const body=Object.fromEntries(fields);delete body.file;body.cycle=cycle;body.targetRevision=Number(body.targetRevision);
    if(file?.size>4194304){setMessage('Escolha um original de até 4 MiB.');return;}
    try{
      if(file?.size){
        const data=await new Promise((resolve,reject) => {const reader=new FileReader();reader.onerror=reject;reader.onload=() => resolve(reader.result.split(',')[1]);reader.readAsDataURL(file);});
        body.evidence={name:file.name,data};
      }
      const key=JSON.stringify(body);
      if(attempt.current?.key!==key)attempt.current={key,id:crypto.randomUUID()};
      if(await save('observe',{...body,observation:attempt.current.id})){attempt.current=null;form.reset();}
    }catch{setMessage('Não foi possível ler o arquivo.');}
  }
  return <section>
    <label>Ciclo do novo registro<select disabled={busy} value={cycle} onChange={(e) => setCycle(e.target.value)}>
      {m.cycles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select></label>
    {target && <p><strong>{target.indicator}</strong> · Linha de base {target.baseline} · Meta {target.target} · Prazo {date(target.due)}</p>}
    {view.canPlan && <details><summary>{target?'Revisar meta e prazo':'Planejar indicador e meta'}</summary>
      <form key={target?.revision||0} onSubmit={(e) => {e.preventDefault();save('target',{...Object.fromEntries(new FormData(e.currentTarget)),cycle,revision:target?.revision||0});}}>
        <label>Indicador<input name="indicator" required defaultValue={target?.indicator}/></label>
        <label>Linha de base<input name="baseline" required defaultValue={target?.baseline}/></label>
        <label>Meta<input name="target" required defaultValue={target?.target}/></label>
        <label>Prazo<input type="date" name="due" required defaultValue={target?.due}/></label><button disabled={busy}>Salvar meta</button>
      </form>
    </details>}
    {target && view.canObserve && <details><summary>Registrar acompanhamento</summary><form onSubmit={observe}>
      <label>Meta observada<select name="targetRevision">{m.targets.map((t) => <option key={t.revision} value={t.revision}>Revisão {t.revision} · {t.target}</option>)}</select></label>
      <label>Data da observação<input type="date" name="observed" required/></label>
      <label>Evidências quantitativas<textarea name="quantitative" maxLength={4000}/></label>
      <label>Evidências qualitativas<textarea name="qualitative" maxLength={4000}/></label>
      <label>Participação dos trabalhadores<textarea name="participation" maxLength={4000} required/></label>
      <label>Comprovante da observação<input type="file" name="file"/></label>
      <button disabled={busy}>Guardar observação</button>
    </form></details>}
    {m.targets.length>0 && <details><summary>Histórico das metas</summary>{m.targets.map((t) => <p key={t.revision}>
      Revisão {t.revision} · {cycleName(t.cycle)} · {t.indicator} · {t.baseline} → {t.target} · {date(t.due)} · {t.author}</p>)}</details>}
    {m.observations.map((o) => <article key={o.id}><h4>Observação de {date(o.observed)} · {cycleName(o.cycle)}</h4>
      <p>Meta de referência · revisão {o.targetRevision} · {o.author}</p>
      {o.quantitative && <p>Registro quantitativo · {o.quantitative}</p>}
      {o.qualitative && <p>Registro qualitativo · {o.qualitative}</p>}
      <p>Participação dos trabalhadores · {o.participation}</p>
      {o.evidence && <button onClick={() => download(o)}>Baixar {o.evidence}</button>}
      {o.reviews.length===0 && <p>Aguardando conclusão técnica.</p>}
      {o.reviews.map((r) => <p key={r.revision}><strong>{outcomes[r.outcome]}</strong> · {r.rationale}<br/>{r.author} · {cycleName(r.cycle)} · {new Date(r.at).toLocaleString('pt-BR')}</p>)}
      {view.canReview && <details><summary>Registrar conclusão técnica</summary><form key={o.reviews.length} onSubmit={(e) => {
        e.preventDefault();save('review',{...Object.fromEntries(new FormData(e.currentTarget)),cycle,observation:o.id,revision:o.reviews[0]?.revision||0});
      }}><label>Conclusão<select name="outcome" defaultValue="" required><option value="" disabled>Selecione</option>
        {Object.entries(outcomes).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>Fundamentação<textarea name="rationale" required maxLength={4000}/></label><button disabled={busy}>Registrar revisão</button>
      </form></details>}
    </article>)}
  </section>;
}
