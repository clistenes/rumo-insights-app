'use client';

import { useEffect, useRef, useState } from 'react';

const decisions = { accept: 'Aceitar', adapt: 'Adaptar', replace: 'Substituir', create: 'Criar medida própria', defer: 'Adiar', decline: 'Recusar' };

export default function PreventiveMeasures({ access, showPreliminary, editable, refresh, poll=false, opinions }) {
  const [data, setData] = useState(null);
  const [preliminary, setPreliminary] = useState([]);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller=new AbortController();let sequence=0;
    async function load(){
      const current=++sequence;
      try{
        const [plan,records]=await Promise.all([access('/prevention',{signal:controller.signal}),
          showPreliminary?access('/preliminary',{signal:controller.signal}):Promise.resolve([])]);
        if(!controller.signal.aborted && current===sequence){setData(plan);setPreliminary(records);}
      }catch(e){if(!controller.signal.aborted && current===sequence){setData(null);setMessage(e.message);}}
    }
    load();
    const timer=poll && setInterval(load,15000);
    return ()=>{controller.abort();if(timer)clearInterval(timer);};
  },[access,showPreliminary,poll,version]);

  async function save(route, body) {
    setBusy(true); setMessage('');
    try {
      await access('/prevention'+route, { method: 'POST', body });
      await refresh?.(); setMessage('Alteração salva no plano deste ciclo.'); setVersion((v) => v + 1); return true;
    } catch (err) { setMessage(err.message); if (err.status === 409) setVersion((v) => v + 1); return false; }
    finally { setBusy(false); }
  }
  return <section aria-label="Decisões preventivas">
    <p role="status">{message || (!data ? 'Consultando plano…' : '')}</p>
    {data && <>
      {opinions?.(preliminary,async()=>{setVersion(v=>v+1);await refresh?.();})}
      {editable && <details><summary>Selecionar recomendação ou criar medida</summary>
        <Decision library={data.library} preliminary={preliminary} save={save} busy={busy} />
      </details>}
      {editable && data.available.length > 0 && <form onSubmit={(e) => {
        e.preventDefault(); save('/link', { id: new FormData(e.currentTarget).get('id') });
      }}><label>Medida existente da empresa<select required name="id" defaultValue=""><option value="" disabled>Selecione</option>
        {data.available.map((m) => <option key={m.id} value={m.id}>{m.title} · {m.origin}</option>)}
      </select></label><button disabled={busy}>Vincular medida a este ciclo</button></form>}
      {data.measures.map((m) => <article key={m.id}><h5>{m.title}</h5>
        <p>{decisions[m.decision]} · ciclo de origem {m.origin}</p>
        {m.hazards?.length>0 ? m.hazards.map(h=><p key={h.id}>Levantamento preliminar · {h.location} · {h.observation} · Decisão {h.revision}</p>) :
          m.location && <p>Levantamento preliminar · {m.location}</p>}
        {m.technicalReview && <p>Para alterar esta medida, abra Pareceres e aprovação de medidas no ciclo de origem.</p>}
        {m.recommendation && <Recommendation item={m.recommendation} />}
        {editable && !m.technicalReview && <details><summary>Revisar decisão da empresa</summary>
          <Decision key={m.revision} item={m} library={data.library} preliminary={preliminary} save={save} busy={busy} />
        </details>}
        <details><summary>Histórico de decisões</summary>{m.history.map((h) => <div key={h.revision}>
          <strong>{decisions[h.decision]} · {h.title}</strong><p>{h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>
          {h.justification && <p>{h.justification}</p>}
        </div>)}</details>
      </article>)}
    </>}
  </section>;
}

function Recommendation({ item }) {
  return <details><summary>Recomendação original Rumo · {item.hazard}</summary>
    <p>{item.title}</p><p>{item.kind} · {item.responsible}</p><p>{item.implementation}</p><p>Indicador sugerido · {item.indicator}</p>
  </details>;
}

function Decision({ item, library, preliminary, save, busy }) {
  const [ref, setRef] = useState(item?.recommendation?.id || '');
  const [decision, setDecision] = useState(item?.decision || 'create');
  const key = useRef(null);
  const rec = library.find((r) => r.id === ref);
  const ownTitle = ['create','adapt','replace'].includes(decision);
  const reason = ['adapt','replace','defer','decline'].includes(decision);
  return <form onSubmit={async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    key.current ||= crypto.randomUUID();
    const ok = await save('/decisions', { id: item?.id || key.current, revision: item?.revision || 0,
      decision, recommendation: ref, title: fields.get('title') || '', justification: fields.get('justification') || '',
      preliminary: item?.preliminary || null, hazards: fields.getAll('hazards'),
    });
    if (ok && !item) { form.reset(); setRef(''); setDecision('create'); key.current = null; }
  }}>
    {!item && <label>Biblioteca de medidas<select value={ref} onChange={(e) => {
      setRef(e.target.value); setDecision(e.target.value ? 'accept' : 'create');
    }}><option value="">Medida própria da empresa</option>
      {[...new Set(library.map((m) => m.hazard))].map((h) => <optgroup key={h} label={h}>
        {library.filter((m) => m.hazard === h).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
      </optgroup>)}
    </select></label>}
    {!item && rec && <Recommendation item={rec} />}
    {preliminary.length>0 && <fieldset><legend>Perigos no levantamento preliminar (opcional)</legend>
      <p>Selecione um ou mais registros. Os vínculos já registrados serão preservados.</p>
      {preliminary.map(r=>{
        const linked=item?.hazards?.some(h=>h.id===r.id);
        return <label key={r.id}><input type="checkbox" name="hazards" value={r.id} disabled={linked} defaultChecked={linked}/>
          {r.location} · {r.observation}</label>;
      })}
    </fieldset>}
    <label>Decisão da empresa<select value={decision} onChange={(e) => setDecision(e.target.value)}>
      {Object.entries(decisions).filter(([k]) => ref ? k !== 'create' : k === 'create').map(([k,v]) => <option key={k} value={k}>{v}</option>)}
    </select></label>
    {ownTitle && <label>Medida assumida<textarea name="title" maxLength={1000} required defaultValue={item?.title || rec?.title || ''} /></label>}
    <label>Justificativa<textarea name="justification" maxLength={2000} required={reason} defaultValue={item?.history[0]?.justification} /></label>
    <button disabled={busy}>Salvar decisão</button>
  </form>;
}
