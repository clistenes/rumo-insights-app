'use client';

import {useState} from 'react';

export default function Structure({ stage, task, revision, save }) {
  const [newTask, setNewTask] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function change(action, fields) {
    setBusy(true);
    try { await save({stage:stage.name, action, activity:task.id, revision, ...fields}); setNewTask(false); setMessage('Roteiro atualizado.'); }
    catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  const pos = stage.activities.findIndex((a) => a.id === task.id);
  return <details><summary>Adaptar sequência e atividades complementares</summary>
    {message && <p role="status">{message}</p>}
    <button type="button" disabled={busy || pos === 0} onClick={() => change('up')}>Antecipar atividade na etapa</button>
    <button type="button" disabled={busy || pos === stage.activities.length-1} onClick={() => change('down')}>Mover para depois</button>
    <button type="button" onClick={() => setNewTask(!newTask)}>{newTask ? 'Voltar à atividade atual' : 'Adicionar atividade complementar'}</button>
    {(newTask || task.complementary) && <form key={String(newTask) + task.id} onSubmit={(e) => {
      e.preventDefault(); const fields=Object.fromEntries(new FormData(e.currentTarget));
      change('save',{...fields,activity:newTask ? crypto.randomUUID() : task.id});
    }}>
      <label>Título<input name="name" required maxLength={200} defaultValue={newTask ? '' : task.name}/></label>
      <label>Orientação<textarea name="guide" required maxLength={2000} defaultValue={newTask ? '' : task.guide}/></label>
      <label>Exemplo de evidência<input name="evidence" required maxLength={1000} defaultValue={newTask ? '' : task.evidence}/></label>
      <button disabled={busy}>Salvar atividade complementar</button>
    </form>}
  </details>;
}
