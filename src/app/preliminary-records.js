'use client';

import { useEffect, useState } from 'react';

const labels = {
  location: 'Local e atividade', observation: 'Situação observada',
  source: 'Fonte', response: 'Providência imediata',
};

export default function PreliminaryRecords({ access, editable, cycleId, label, cache, poll=false }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let sequence=0;
    async function refresh(){
      const current=++sequence;
      try{
        const next=await access({signal:controller.signal});
        if(!controller.signal.aborted && current===sequence)setRows(next);
      }catch(e){
        if(!controller.signal.aborted && current===sequence){setRows(null);setMessage(e.message);}
      }
    }
    refresh();
    const timer=poll && setInterval(refresh,15000);
    return ()=>{controller.abort();if(timer)clearInterval(timer);};
  }, [access, open, poll, version]);

  function edit() {
    let saved;
    try { if(cache)saved = JSON.parse(sessionStorage.getItem(cache)); } catch { /* Storage is optional. */ }
    setDraft(saved || { id: crypto.randomUUID() });
  }
  function update(name, value) {
    const next = { ...draft, [name]: value };
    setDraft(next);
    try { if(cache)sessionStorage.setItem(cache, JSON.stringify(next)); } catch { /* Still editable in memory. */ }
  }
  function clear() {
    try { if(cache)sessionStorage.removeItem(cache); } catch { /* No cached draft. */ }
    setDraft(null);
  }
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      await access({ method: 'POST', body: draft });
      clear(); setVersion((v) => v + 1); setMessage('Levantamento salvo no inventário deste ciclo.');
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }

  return <details id={'preliminary-' + cycleId} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>{(label || 'Inventário')+' · Levantamento preliminar'}</summary>
    {open && <>
      <p>Registre os perigos evidentes e as providências adotadas. O levantamento pode começar antes da coleta.</p>
      <p role="status">{message || (rows === null ? 'Consultando levantamento…' : '')}</p>
      {typeof document !== 'undefined' && document.getElementById('journey-preliminary-' + cycleId) && <button type="button" onClick={() => {
        const origin = document.getElementById('journey-preliminary-' + cycleId);
        origin?.focus(); origin?.scrollIntoView({ block: 'center' });
      }}>Voltar à atividade da Jornada</button>}
      {rows?.length === 0 && <p>Nenhuma observação registrada neste ciclo.</p>}
      {rows?.map((r) => <article key={r.id} id={'observation-' + cycleId + '-' + r.id}>
        <h5>{r.location}</h5><p>{r.observation}</p><p>Fonte · {r.source}</p><p>Providência · {r.response}</p>
        <p>{r.author} · {new Date(r.at).toLocaleString('pt-BR')}</p>
      </article>)}
      {editable && rows!==null && (draft ? <form onSubmit={save}>
        {Object.entries(labels).map(([name, label]) => <label key={name}>{label}
          <textarea required maxLength={2000} value={draft[name] || ''} onChange={(e) => update(name, e.target.value)} />
        </label>)}
        <button disabled={busy}>Salvar levantamento</button>
        <button type="button" disabled={busy} onClick={() => { if (window.confirm('Descartar o rascunho deste levantamento?')) clear(); }}>Descartar rascunho</button>
      </form> : <button type="button" onClick={edit}>{cache?'Registrar observação ou retomar rascunho':'Registrar observação'}</button>)}
    </>}
  </details>;
}
