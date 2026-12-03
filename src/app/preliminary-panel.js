'use client';

import { useEffect, useState } from 'react';
import { request } from './demo-request';

const labels = {
  location: 'Local e atividade', observation: 'Situação observada',
  source: 'Fonte', response: 'Providência imediata',
};

export default function PreliminaryPanel({ base, profile, path, cycleId, label }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState(null);
  const cache = 'rumo.preliminary.' + profile.token + '.' + cycleId;
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    request(base, profile, path, { signal: controller.signal })
      .then((next) => { if (!controller.signal.aborted) setRows(next); })
      .catch((e) => { if (!controller.signal.aborted) { setRows(null); setMessage(e.message); } });
    return () => controller.abort();
  }, [base, open, path, profile, version]);

  function edit() {
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(cache)); } catch { /* Storage is optional. */ }
    setDraft(saved || { id: crypto.randomUUID() });
  }
  function update(name, value) {
    const next = { ...draft, [name]: value };
    setDraft(next);
    try { sessionStorage.setItem(cache, JSON.stringify(next)); } catch { /* Still editable in memory. */ }
  }
  function clear() {
    try { sessionStorage.removeItem(cache); } catch { /* No cached draft. */ }
    setDraft(null);
  }
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      await request(base, profile, path, { method: 'POST', body: draft });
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
      {profile.mode === 'client' && (draft ? <form onSubmit={save}>
        {Object.entries(labels).map(([name, label]) => <label key={name}>{label}
          <textarea required maxLength={2000} value={draft[name] || ''} onChange={(e) => update(name, e.target.value)} />
        </label>)}
        <button disabled={busy}>Salvar levantamento</button>
        <button type="button" disabled={busy} onClick={() => { if (window.confirm('Descartar o rascunho deste levantamento?')) clear(); }}>Descartar rascunho</button>
      </form> : <button type="button" onClick={edit}>Registrar observação ou retomar rascunho</button>)}
    </>}
  </details>;
}
