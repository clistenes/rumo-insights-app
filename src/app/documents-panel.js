'use client';

import { useEffect, useRef, useState } from 'react';
import { useModule } from './module-menu';
import SelectionPanel from './selection-panel';
import { ReportPreview } from './report-panel';
import PlanPreview from './plan-preview';
import { request } from './demo-request';

export default function DocumentsPanel({ base, profile, path, label }) {
  const [open,setOpen] = useState(false);
  return <details onToggle={(e) => setOpen(e.currentTarget.open)}><summary>{label || 'Documentos do ciclo'}</summary>
    {open && <Documents base={base} profile={profile} path={path + '/documents'} />}
  </details>;
}

function Documents({ base, profile, path }) {
  const evidence=useModule("evidencias");
  const [view,setView] = useState(null);
  const [message,setMessage] = useState('');
  const [revision,setRevision] = useState(0);
  const [busy,setBusy] = useState(false);
  const uploadID = useRef(null);
  const emissions = useRef({});
  const admin = profile.mode === 'client';
  useEffect(() => {
    const controller=new AbortController();
    request(base,profile,path,{signal:controller.signal})
      .then((data) => { if (!controller.signal.aborted) setView(data); })
      .catch((e) => { if (!controller.signal.aborted) {setView(null);setMessage(e.message);} });
    return () => controller.abort();
  },[base,profile,path,revision]);
  async function save(route,body) {
    setBusy(true);setMessage('');
    try { await request(base,profile,path+route,{method:'POST',body}); setMessage('Registro salvo.'); setRevision((r) => r+1); return true; }
    catch (err) { setMessage(err.message); if (err.status===409) setRevision((r) => r+1); return false; }
    finally { setBusy(false); }
  }
  async function generate(kind) {
    const revision = view.pathway.revision;
    const key = [path,revision,kind].join('/');
    const id = emissions.current[key] ||= crypto.randomUUID();
    if (await save('/'+kind,{id,pathwayRevision:revision})) delete emissions.current[key];
  }
  async function registerEvidence(plan,measure,execution) {
    const key=[path,plan,measure,execution].join('/');
    const id=emissions.current[key] ||= crypto.randomUUID();
    if(await save('/evidence',{id,plan,measure,execution})) delete emissions.current[key];
  }
  async function download(doc,f) {
    try {
      const file=await request(base,profile,path+'/'+doc.id+'/'+f.format,{binary:true});
      const href=URL.createObjectURL(file);const a=document.createElement('a');a.href=href;a.download=f.name;a.click();
      setTimeout(() => URL.revokeObjectURL(href),1000);
    } catch (err) { setMessage(err.message);setRevision((r) => r+1); }
  }
  return <section><p role="status">{message || (!view ? 'Consultando documentos…' : '')}</p>
    {view && <>
      <h5>Enquadramento informado pela empresa</h5>
      <p>{view.pathway ? (view.pathway.pathway==='pgr' ? 'Com PGR' : 'Dispensa registrada') : 'Pendente de registro'}</p>
      {view.pathway?.grounds && <p>{view.pathway.grounds}</p>}
      {admin && <PathwayForm key={view.pathway?.revision || 0} current={view.pathway} busy={busy} save={save} />}
      {view.history.length>0 && <details><summary>Histórico do enquadramento</summary>
        {view.history.map((h) => <p key={h.revision}>Revisão {h.revision} · {h.pathway==='pgr' ? 'Com PGR' : 'Dispensa registrada'} · {h.author} · {new Date(h.at).toLocaleString('pt-BR')}{h.grounds && ' · '+h.grounds}</p>)}
      </details>}
      {view.pathway && <>
        <p>{view.pathway.pathway==='pgr' ? 'Percurso · AEP → Inventário → medida → evidência → acompanhamento' : 'Percurso · AEP → medida → evidência → acompanhamento'}</p>
        {!view.documents.some((d) => d.kind==='aep' && d.pathwayRevision===view.pathway.revision) && <p>AEP pendente para o enquadramento atual.</p>}
        {view.pathway.pathway==='pgr' && <div>
          {view.matrixReleased ? <button disabled={busy || !view.documents.some((d) => d.kind==='aep' && d.pathwayRevision===view.pathway.revision)} onClick={() => generate('inventory')}>Gerar inventário em Word e Excel</button> : <p>Inventário aguardando liberação da matriz.</p>}
        </div>}
        {admin && <button disabled={busy || !view.documents.some((d) => d.pathwayRevision===view.pathway.revision && d.kind===(view.pathway.pathway==='pgr' ? 'inventory' : 'aep'))}
          onClick={() => generate('plan')}>Gerar extrato do plano em PDF</button>}
        {admin && <details><summary>Registrar original da AEP</summary><form onSubmit={async (e) => {
          e.preventDefault();const form=e.currentTarget;const fields=new FormData(form);const file=fields.get('file');
          if (!file?.size || file.size>4194304) {setMessage('Anexe o original com até 4 MiB.');return;}
          try {
            const data=await new Promise((resolve,reject) => {const reader=new FileReader();reader.onload=() => resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
            if (uploadID.current?.file!==file || uploadID.current?.title!==fields.get('title')) uploadID.current={file,title:fields.get('title'),id:crypto.randomUUID()};
            if (await save('/aep',{id:uploadID.current.id,pathwayRevision:view.pathway.revision,title:fields.get('title'),file:{name:file.name,data}})) {uploadID.current=null;form.reset();}
          } catch {setMessage('Não foi possível ler o arquivo.');}
        }}><label>Título da avaliação<input name="title" required maxLength={200} defaultValue="Avaliação ergonômica preliminar"/></label>
          <label>Arquivo original da AEP<input type="file" name="file" required/></label>
          <button disabled={busy}>Guardar original da AEP</button></form></details>}
      </>}
      {admin && <SelectionPanel base={base} profile={profile} path={path} documents={view.documents} refresh={revision} />}
      {view.documents.map((d) => <article key={d.id}><h5>{d.title} · versão {d.version}</h5>
        <p>{d.pathwayRevision && 'Revisão de enquadramento '+d.pathwayRevision+' · '}{d.details.state==='signed' && 'Assinado · '}{d.author} · {new Date(d.at).toLocaleString('pt-BR')}</p>
        {d.details.feedback && <ReportPreview report={d.details.feedback}/>}
        {d.details.report && <ReportPreview report={d.details.report}/>}
        {d.kind==='plan' && <PlanPreview details={d.details} busy={busy} registerEvidence={admin && evidence ? (m,e) => registerEvidence(d.id,m,e) : undefined} />}
        {d.formats.map((f) => <div key={f.format}><button type="button" onClick={() => download(d,f)}>Baixar {f.name}</button>
          <details><summary>Integridade do original</summary><p>{f.size} bytes · SHA-256 <code style={{overflowWrap:'anywhere'}}>{f.sha256}</code></p></details></div>)}
      </article>)}
    </>}
  </section>;
}

function PathwayForm({ current,busy,save }) {
  const [value,setValue] = useState(current?.pathway || 'pgr');
  return <details><summary>Registrar enquadramento</summary><form onSubmit={(e) => {
    e.preventDefault();save('/pathway',{pathway:value,grounds:new FormData(e.currentTarget).get('grounds'),revision:current?.revision || 0});
  }}>
    <label>Percurso documental<select value={value} onChange={(e) => setValue(e.target.value)}>
      <option value="pgr">Com PGR</option><option value="dispensa">Dispensa já registrada</option>
    </select></label>
    <label>Fundamento e referência<textarea name="grounds" required={value==='dispensa'} maxLength={2000} defaultValue={current?.grounds}/></label>
    <button disabled={busy}>Salvar enquadramento</button>
  </form></details>;
}
