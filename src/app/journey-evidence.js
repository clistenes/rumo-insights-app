'use client';

import { useEffect, useRef, useState } from 'react';
import { request } from './demo-request';

export default function JourneyEvidence({ base, profile, url, task, stages, editable, accessRevision, selectTask }) {
  const [files, setFiles] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const pending = useRef(null);
  const activities = stages.flatMap((stage) => stage.activities);
  const path = url + '/evidence';
  useEffect(() => {
    const controller = new AbortController();
    request(base, profile, path, { signal: controller.signal })
      .then((rows) => { if (!controller.signal.aborted) setFiles(rows); })
      .catch((err) => { if (!controller.signal.aborted) { setFiles([]); setStatus(err.message); } });
    return () => controller.abort();
  }, [base, profile, path, version, accessRevision]);

  async function attach(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const existing = fields.get('existing');
    let body = { activity: task.id, id: existing };
    setBusy(true);
    try {
      if (!existing) {
        const file = fields.get('file');
        if (!file?.size || file.size > 4 * 1024 * 1024) throw new Error('Selecione um arquivo de até 4 MiB.');
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => reject(new Error('O navegador não conseguiu ler o arquivo.'));
          reader.readAsDataURL(file);
        });
        if (pending.current?.file !== file || pending.current?.activity !== task.id) pending.current = { file, activity: task.id, id: crypto.randomUUID() };
        body = { activity: task.id, id: pending.current.id, file: { name: file.name, data } };
      }
      await request(base, profile, path, { method: 'POST', body });
      pending.current = null; form.reset(); setVersion((v) => v + 1);
      setStatus('Evidência vinculada à atividade.');
    } catch (error) { setStatus(error.message); }
    finally { setBusy(false); }
  }

  async function download(file) {
    try {
      const blob = await request(base, profile, path + '/' + file.id, { binary: true });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = href; link.download = file.name; link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (error) { setFiles([]); setVersion((v) => v + 1); setStatus(error.message); }
  }
  const linked = files.filter((f) => f.activities.includes(task.id));
  const others = files.filter((f) => !f.activities.includes(task.id));
  return <section>
    <h5>Evidências da atividade</h5>
    {status && <p role="status">{status}</p>}
    {linked.map((f) => <p key={f.id}><button type="button" onClick={() => download(f)}>Baixar {f.name}</button></p>)}
    {editable && <>
      <form onSubmit={attach}><label>Anexar arquivo de até 4 MiB<input type="file" name="file" required /></label>
        <button disabled={busy}>Anexar evidência</button></form>
      {others.length > 0 && <form onSubmit={attach}><label>Evidência existente<select name="existing" required defaultValue="">
        <option disabled value="">Escolha o original</option>{others.map((f) => <option key={f.id} value={f.id}>{f.name} · {f.author}</option>)}
      </select></label><button disabled={busy}>Vincular evidência existente</button></form>}
    </>}
    <details><summary>Evidências e atas do ciclo</summary>
      {files.length === 0 && <p>Nenhum arquivo disponível.</p>}
      {files.map((f) => <article key={f.id}><strong>{f.name}</strong>
        <p>{f.author} · {new Date(f.uploadedAt).toLocaleString('pt-BR')} · {f.size} bytes</p>
        <button type="button" onClick={() => download(f)}>Baixar original</button>
        {f.activities.map((id) => <button key={id} type="button" onClick={() => selectTask(id)}>
          Abrir atividade · {activities.find((a) => a.id === id)?.name || id}
        </button>)}
      </article>)}
    </details>
  </section>;
}
