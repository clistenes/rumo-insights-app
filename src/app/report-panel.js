'use client';

import { useEffect, useState } from 'react';
import { request as demoRequest } from './demo-request';

const models={executive_report:'Resumo executivo',technical_report:'Relatório técnico'};
const states={draft:'Rascunho',review:'Em revisão',approved:'Aprovado para assinatura',signed:'Assinado'};
const fields={analysis:'Análise coletiva',priorities:'Prioridades acordadas',listening:'Síntese qualitativa revisada',next:'Próximos passos e conclusão'};

export function ReportPreview({ report }){
  return <details><summary>Consultar conteúdo da versão</summary>
    <p>{report.organization} · {report.cycle}<br/>Coleta · {report.collection}<br/>Método · {report.method}</p>
    {report.brand && <p>Emissão · {report.brand.issuer}<br/>{report.brand.credit}{report.brand.showFarol && <><br/>Método FAROL</>}</p>}
    {report.sections.map((s) => <details key={s.title}><summary>{s.title}</summary>
      {s.lines.map((line,i) => <p key={i} style={{whiteSpace:'pre-line'}}>{line}</p>)}
    </details>)}
  </details>;
}

export default function ReportPanel({ base,profile,path,request=demoRequest }) {
  const [open,setOpen]=useState(false);
  return <details onToggle={(e) => {if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Redação e revisão de relatórios</summary>
    {open && <ReportDesk request={request} base={base} profile={profile} path={path+'/reports'}/>}
  </details>;
}

function ReportDesk({ base,profile,path,request }) {
  const [model,setModel]=useState('executive_report');
  const [desk,setDesk]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(() => {
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then((v) => {if(!c.signal.aborted)setDesk(v);})
      .catch((e) => {if(!c.signal.aborted){setDesk(null);setMessage(e.message);}});
    return () => c.abort();
  },[base,profile,path,refresh,request]);
  const history=desk?.reports.filter((r) => r.kind===model)||[];
  const current=history[0];
  async function change(endpoint,body){
    setBusy(true);setMessage('');
    try{
      await request(base,profile,path+'/'+endpoint,{method:'POST',body});
      setRefresh((n) => n+1);setMessage('Alteração registrada.');
    }catch(e){setMessage(e.message);if(e.status===409)setRefresh((n) => n+1);}
    finally{setBusy(false);}
  }
  const transition=(operation) => change(model,{revision:current?.revision||0,operation});
  return <section><p role="status">{message}</p>
    <label>Modelo<select disabled={busy || profile.canWrite===false} value={model} onChange={(e) => setModel(e.target.value)}>
      {Object.entries(models).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {desk && <>
      <h5>{models[model]}{current && ' · versão '+current.version+' · '+states[current.state]}</h5>
      <details key={model+'-'+(current?.revision||0)}><summary>{current?.state==='signed'?'Redigir correção em nova versão':'Editar redação'}</summary>
        <form onSubmit={(e) => {e.preventDefault();const narrative=Object.fromEntries(new FormData(e.currentTarget));
          change(model,{revision:current?.revision||0,operation:'save',narrative});}}>
          {Object.entries(fields).filter(([key]) => key!=='listening'||model==='technical_report').map(([key,label]) =>
            <label key={key}>{label}<textarea name={key} defaultValue={current?.narrative[key]||''} maxLength={12000}/></label>)}
          <button disabled={busy || profile.canWrite===false}>Salvar rascunho</button>
        </form>
      </details>
      {current && <ReportPreview report={current.preview}/>}
      {current?.state==='draft' && <button disabled={busy || profile.canWrite===false} onClick={() => transition('review')}>Enviar para revisão</button>}
      {current?.state==='review' && <button disabled={busy || profile.canWrite===false} onClick={() => transition('approve')}>Aprovar redação</button>}
      {current?.state==='approved' && (desk.canSign
        ? <button disabled={busy || profile.canWrite===false} onClick={() => transition('sign')}>{profile.individual?'Assinar com minha credencial habilitada':'Assinar com a credencial de demonstração'}</button>
        : <p>Aguardando assinatura por pessoa com credencial habilitada.</p>)}
      {history.filter((r) => r.document).map((r) => <article key={r.document}>
        <strong>Versão {r.version} · assinada por {r.author}</strong><p>{r.published?'Disponibilizada à empresa':'Em guarda técnica'}</p>
        <button disabled={busy || profile.canWrite===false} onClick={() => change('publication',{document:r.document,revision:r.publicationRevision,publish:!r.published})}>
          {r.published?'Retirar disponibilização':'Disponibilizar versão assinada'}</button>
      </article>)}
      {history.length>0 && <details><summary>Histórico editorial</summary>
        {history.map((r) => <p key={r.revision}>Versão {r.version} · revisão {r.revision} · {states[r.state]} · {r.author} · {new Date(r.at).toLocaleString('pt-BR')}</p>)}
      </details>}
    </>}
  </section>;
}
