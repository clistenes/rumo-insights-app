'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';
import styles from './assessment-panel.module.css';

const sources = ['Entrevista', 'Observação', 'Grupo de discussão', 'Análise documental'];

export default function FieldworkPanel({ base, profile, path, scopes, request=demoRequest, selection, returnToReview }) {
  const [opened, setOpened] = useState(false);
  const panel = useRef(null);
  useEffect(() => {
    if (selection) {
      panel.current.open = true;
      panel.current.querySelector('summary').focus();
    }
  }, [selection]);
  return <details ref={panel} onToggle={(event) => { if (event.target===event.currentTarget) setOpened(event.currentTarget.open); }}>
    <summary>Caderno de campo da equipe técnica</summary>
    {opened && <Fieldwork request={request} base={base} profile={profile} path={path + '/fieldwork'} scopes={scopes}
      selection={selection} returnToReview={() => { if (!returnToReview()) panel.current.querySelector('summary').focus(); }} />}
  </details>;
}

function Fieldwork({ base, profile, path, scopes, request, selection, returnToReview }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');
  const [source, setSource] = useState(sources[0]);
  const [theme, setTheme] = useState('');
  const [suggested, setSuggested] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const modelRequest = useRef(null);
  const [codes, setCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const key = useRef(null);
  const listId = useId();
  const knownCodes = [...new Set(data?.notes.flatMap((note) => note.codes) || [])].sort();
  const notes = selection ? data?.notes.filter(note => note.reviewTheme ? note.reviewTheme === selection.theme
    : note.theme.toLocaleLowerCase('pt-BR') === selection.theme.toLocaleLowerCase('pt-BR')) : data?.notes;
  useEffect(() => () => modelRequest.current?.abort(), []);

  function clearSuggestion() {
    modelRequest.current?.abort();
    setSuggesting(false);
    setSuggested('');
  }

  async function suggest(form) {
    const note = form.elements.note.value.trim();
    if (!note) { form.elements.note.focus(); form.elements.note.reportValidity(); return; }
    clearSuggestion();
    const controller = new AbortController();
    modelRequest.current = controller;
    setSuggesting(true);
    setMessage('');
    try {
      const result = await request(base, profile, path + '/suggest', {method:'POST', body:{note}, signal:controller.signal});
      if (controller.signal.aborted || !form.isConnected) return;
      setSuggested(result.theme);
      if (!result.theme) setMessage('O modelo não encontrou um tema adequado. Preencha o campo Tema.');
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error.message);
    } finally {
      if (modelRequest.current === controller) setSuggesting(false);
    }
  }

  useEffect(() => {
    let active;
    async function load() {
      active?.abort();
      const controller = new AbortController();
      active = controller;
      try {
        const next = await request(base, profile, path, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setData(next);
        setLoadError('');
      } catch (error) {
        if (controller.signal.aborted) return;
        setData(null);
        setCodes([]);
        modelRequest.current?.abort();
        setSuggested('');
        setTheme('');
        setLoadError(error.message);
      }
    }
    load();
    const timer = setInterval(load, 15000);
    window.addEventListener('focus', load);
    return () => { active.abort(); clearInterval(timer); window.removeEventListener('focus', load); };
  }, [base, profile, path, version, request]);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const participants = source === 'Análise documental' ? [] : codes;
    if (source !== 'Análise documental' && (!participants.length || (source === 'Entrevista' && participants.length !== 1))) {
      setMessage('Selecione as pessoas do registro. Para entrevista, selecione uma pessoa.'); return;
    }
    clearSuggestion();
    setBusy(true);
    const body = { sector: fields.get('sector'), theme: fields.get('theme'), source, note: fields.get('note'), participants };
    const fingerprint = JSON.stringify(body);
    if (key.current?.fingerprint !== fingerprint) key.current = { fingerprint, id: crypto.randomUUID() };
    try {
      await request(base, profile, path, { method: 'POST', body: { ...body, id: key.current.id } });
      form.reset(); key.current = null; setCodes([]); setSource(sources[0]); setTheme(''); setVersion((v) => v + 1);
      setMessage('Registro salvo no caderno técnico.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <section>
    {loadError ? <p role="alert">{loadError}</p> : <p role="status">{message || (data === null ? 'Consultando registros de campo…' : '')}</p>}
    {data && selection && <button type="button" onClick={returnToReview}>Voltar à revisão de {selection.theme}</button>}
    {data && <>
      {selection && <p role="status">{notes.length} {notes.length === 1 ? 'registro' : 'registros'} de campo sobre {selection.theme}.</p>}
      <div hidden={Boolean(selection)}>
      <p>{data.participants} participante(s) de campo neste ciclo. Reutilize o código da pessoa em entrevistas, observações e grupos. Documentos fornecem contexto.</p>
      {data.themes.length > 0 && <ul>{data.themes.map((t) => <li key={t.theme}>
        {t.theme} · {t.people} de {data.participants} participante(s) de campo · {t.sources.join(', ')}
      </li>)}</ul>}
      {profile.canWrite!==false && <form onSubmit={submit}>
        <label>Fonte<select value={source} onChange={(e) => { setSource(e.target.value); setCodes([]); }}>
          {sources.map((s) => <option key={s}>{s}</option>)}
        </select></label>
        <label>Abrangência<select name="sector">{scopes.map((s) => <option key={s.id || ''} value={s.id || ''}>{s.name}</option>)}</select></label>
        <label>Tema<input name="theme" maxLength={120} required list={listId} value={theme} onChange={e=>setTheme(e.target.value)} /></label>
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
        <label>Nota técnica coletiva<textarea name="note" required maxLength={1500} onChange={clearSuggestion} /></label>
        <p>Registre o contexto observado sem nomes ou transcrições identificáveis.</p>
        {data.canSuggestTheme && <>
          {profile.individual && <p>A IA local recebe apenas categorias do vocabulário de trabalho. Confira o contexto da nota e escolha o tema.</p>}
          <button type="button" disabled={suggesting || busy} onClick={e=>suggest(e.currentTarget.form)}>
            {suggesting ? 'Consultando modelo local…' : 'Sugerir tema com IA local'}</button>
          {suggested && <div><p role="status">Tema sugerido · {suggested}</p>
            <p>Confira se o tema representa o contexto da nota antes de usá-lo.</p>
            <button type="button" disabled={busy} onClick={()=>{setTheme(suggested);setSuggested('');}}>Usar tema sugerido</button></div>}
        </>}
        <button disabled={busy}>Salvar registro de campo</button>
      </form>}
      </div>
      {notes.map((n) => <details key={n.id} className={styles.card}><summary>{n.source} · {n.theme}</summary>
        <p>{scopes.find((s) => (s.id || '') === n.sector)?.name} · {n.author} · {new Date(n.at).toLocaleString('pt-BR')}</p>
        <p>{n.note}</p>
        {n.codes.length > 0 && <p>Códigos de campo · {n.codes.join(', ')}</p>}
      </details>)}
    </>}
  </section>;
}
