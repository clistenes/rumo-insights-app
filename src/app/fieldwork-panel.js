'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';
import styles from './assessment-panel.module.css';

const sources = ['Entrevista', 'Observação', 'Grupo de discussão', 'Análise documental'];

export default function FieldworkPanel({ base, profile, path, scopes, request=demoRequest }) {
  const [opened, setOpened] = useState(false);
  return <details onToggle={(event) => setOpened(event.currentTarget.open)}>
    <summary>Caderno de campo da equipe técnica</summary>
    {opened && <Fieldwork request={request} base={base} profile={profile} path={path + '/fieldwork'} scopes={scopes} />}
  </details>;
}

function Fieldwork({ base, profile, path, scopes, request }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [source, setSource] = useState(sources[0]);
  const [codes, setCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const key = useRef(null);
  const listId = useId();
  const knownCodes = [...new Set(data?.notes.flatMap((note) => note.codes) || [])].sort();

  useEffect(() => {
    const controller = new AbortController();
    request(base, profile, path, { signal: controller.signal })
      .then((next) => { if (!controller.signal.aborted) setData(next); })
      .catch((err) => { if (!controller.signal.aborted) { setData(null); setMessage(err.message); } });
    return () => controller.abort();
  }, [base, profile, path, version, request]);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const participants = source === 'Análise documental' ? [] : codes;
    if (source !== 'Análise documental' && (!participants.length || (source === 'Entrevista' && participants.length !== 1))) {
      setMessage('Selecione as pessoas do registro. Para entrevista, selecione uma pessoa.'); return;
    }
    setBusy(true);
    const body = { sector: fields.get('sector'), theme: fields.get('theme'), source, note: fields.get('note'), participants };
    const fingerprint = JSON.stringify(body);
    if (key.current?.fingerprint !== fingerprint) key.current = { fingerprint, id: crypto.randomUUID() };
    try {
      await request(base, profile, path, { method: 'POST', body: { ...body, id: key.current.id } });
      form.reset(); key.current = null; setCodes([]); setSource(sources[0]); setVersion((v) => v + 1);
      setMessage('Registro salvo no caderno técnico.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <section>
    <p role="status">{message || (data === null ? 'Consultando registros de campo…' : '')}</p>
    {data && <>
      <p>{data.participants} participante(s) de campo neste ciclo. Reutilize o código da pessoa em entrevistas, observações e grupos. Documentos fornecem contexto.</p>
      {data.themes.length > 0 && <ul>{data.themes.map((t) => <li key={t.theme}>
        {t.theme} · {t.people} de {data.participants} participante(s) de campo · {t.sources.join(', ')}
      </li>)}</ul>}
      {profile.canWrite!==false && <form onSubmit={submit}>
        <label>Fonte<select value={source} onChange={(e) => { setSource(e.target.value); setCodes([]); }}>
          {sources.map((s) => <option key={s}>{s}</option>)}
        </select></label>
        <label>Abrangência<select name="sector">{scopes.map((s) => <option key={s.id || ''} value={s.id || ''}>{s.name}</option>)}</select></label>
        <label>Tema<input name="theme" maxLength={120} required list={listId} /></label>
        <datalist id={listId}>{data.themes.map((t) => <option key={t.theme}>{t.theme}</option>)}</datalist>
        {source !== 'Análise documental' && <fieldset>
          <legend>Participantes deste registro</legend>
          {knownCodes.length > 0 && <label>Reutilizar código<select value="" onChange={(e) => setCodes([...new Set([...codes, e.target.value])])}>
            <option value="" disabled>Selecione o código já atribuído</option>
            {knownCodes.filter((c) => !codes.includes(c)).map((c) => <option key={c}>{c}</option>)}
          </select></label>}
          <button type="button" onClick={() => setCodes([...codes, crypto.randomUUID()])}>Gerar código para nova pessoa</button>
          {codes.map((c) => <p key={c}><code>{c}</code> <button type="button" onClick={() => setCodes(codes.filter((x) => x !== c))}>Remover código</button></p>)}
        </fieldset>}
        <label>Nota técnica coletiva<textarea name="note" required maxLength={1500} /></label>
        <p>Registre o contexto observado sem nomes ou transcrições identificáveis.</p>
        <button disabled={busy}>Salvar registro de campo</button>
      </form>}
      {data.notes.map((n) => <details key={n.id} className={styles.card}><summary>{n.source} · {n.theme}</summary>
        <p>{scopes.find((s) => (s.id || '') === n.sector)?.name} · {n.author} · {new Date(n.at).toLocaleString('pt-BR')}</p>
        <p>{n.note}</p>
        {n.codes.length > 0 && <p>Códigos de campo · {n.codes.join(', ')}</p>}
      </details>)}
    </>}
  </section>;
}
