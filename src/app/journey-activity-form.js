'use client';

import {useState} from 'react';

export const statuses = { pending: 'Pendente', underway: 'Em andamento', completed: 'Realizada', inapplicable: 'Não se aplica' };
const empty = { revision: 0, status: 'pending', responsible: '', due: '', started: '', finished: '', note: '' };
export default function ActivityForm({ task, current, cache, save, reload }) {
  const [fields, setFields] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const initial = () => Object.fromEntries(Object.keys(empty).map((k) => [k, current?.[k] ?? empty[k]]));
  function edit() {
    let draft;
    try { if (cache) draft = JSON.parse(sessionStorage.getItem(cache)); } catch { /* Storage optional. */ }
    if (draft && draft.revision !== (current?.revision || 0)) {
      setMessage('Há uma edição mais recente. Confira o histórico e reaplique as alterações do rascunho.');
      setFields({ ...draft, revision: current?.revision || 0 });
    } else { setFields(draft || initial()); setMessage(''); }
  }
  function update(name, value) {
    const next = { ...fields, [name]: value };
    if (name === 'status' && value !== 'completed') next.finished = '';
    setFields(next);
    try { if (cache) sessionStorage.setItem(cache, JSON.stringify(next)); } catch { /* In-memory draft remains available. */ }
  }
  function clear() {
    try { if (cache) sessionStorage.removeItem(cache); } catch { /* No stored draft. */ }
    setFields(null);
  }
  return <div>
    {message && <p role="status">{message}</p>}
    {!fields ? <button type="button" onClick={edit}>{cache ? 'Editar andamento ou retomar rascunho' : 'Editar andamento'}</button> :
      <form onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        try { await save({ ...fields, activity: task.id }); clear(); setMessage('Andamento salvo.'); }
        catch (err) { setMessage(err.message); if ([403,404,409].includes(err.status)) reload(); }
        finally { setBusy(false); }
      }}>
        <label>Situação<select value={fields.status} onChange={(e) => update('status',e.target.value)}>
          {Object.entries(statuses).map(([code,name]) => <option key={code} value={code}>{name}</option>)}
        </select></label>
        <label>Responsável ou contato institucional<input value={fields.responsible} maxLength={200} onChange={(e) => update('responsible',e.target.value)} /></label>
        {[['due','Prazo'],['started','Início efetivo'],['finished','Conclusão efetiva']].map(([k,label]) => <label key={k}>{label}
          <input type="date" value={fields[k]} required={fields.status === 'completed' && k !== 'due'}
            disabled={k === 'finished' && fields.status !== 'completed'} onChange={(e) => update(k,e.target.value)} />
        </label>)}
        <label>Observações e justificativa<textarea value={fields.note} maxLength={2000}
          required={fields.status === 'inapplicable' || (current?.status === 'completed' && fields.status !== 'completed')}
          onChange={(e) => update('note',e.target.value)} /></label>
        <button disabled={busy}>Salvar andamento</button>
        <button type="button" disabled={busy} onClick={() => { if (window.confirm('Descartar as alterações desta atividade?')) clear(); }}>Descartar alterações</button>
      </form>}
  </div>;
}
