'use client';

import {PublicHeader} from '../workspace-shell';
import { useEffect, useRef, useState } from 'react';
import {ChannelLink} from '../external-channel';
import styles from './survey.module.css';

const base = process.env.NEXT_PUBLIC_API_BASE_URL;
const demo = process.env.NEXT_PUBLIC_RUMO_DEMO === 'true';
const individual = process.env.NEXT_PUBLIC_RUMO_LOGIN === 'true';

async function surveyRequest(token, path, options = {}) {
  const native=token.startsWith('convite=');
  const secret=native?token.slice('convite='.length):token;
  const response = await fetch(new URL((native?'/survey':'/v1/survey')+path, base), {
    ...options,
    cache: 'no-store', credentials:'omit',
    headers: { Authorization: `Survey ${secret}`, ...(options.body && { 'Content-Type': 'application/json' }) },
  });
  if (!response.ok) {
    const error = new Error((await response.text()).trim() || 'Não foi possível acessar a coleta.');
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

export default function SurveyPage() {
  const [token, setToken] = useState(null);
  useEffect(() => {
    const read = () => setToken(window.location.hash.slice(1));
    const restore = (event) => { if (event.persisted) window.location.reload(); };
    read();
    window.addEventListener('hashchange', read);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('hashchange', read);
      window.removeEventListener('pageshow', restore);
    };
  }, []);

  return <><PublicHeader>Questionário sobre o trabalho</PublicHeader><main className={`public ${styles.page}`}>
    {base && token && (token.startsWith('convite=')?individual:demo) && /^(?:convite=)?[A-Za-z0-9_-]{43}$/.test(token) ? <Survey key={token} token={token} /> :
      <p role="status">{token === null ? 'Abrindo coleta…' : 'Abra o convite de coleta fornecido pela empresa.'}</p>}
  </main></>;
}

function Survey({ token }) {
  const [data, setData] = useState(null);
  const [sector, setSector] = useState('');
  const [phase, setPhase] = useState('intro');
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const term = useRef(null);
  const focusTarget = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    surveyRequest(token, '', { signal: controller.signal }).then((info) => {
      if (!controller.signal.aborted) setData(info);
    }).catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [token, attempt]);

  useEffect(() => {
    if (phase === 'done' || (attempt > 0 && phase === 'intro' && (data || error))) {
      focusTarget.current?.focus();
    }
  }, [data, error, phase, attempt]);

  function restart() {
    setData(null);
    setError('');
    setSector('');
    setPhase('intro');
    setAttempt((n) => n + 1);
    window.scrollTo(0, 0);
  }

  if (!data) return <>
    <h1>Coleta</h1><p ref={focusTarget} tabIndex={-1} role="status">{error || 'Consultando convite…'}</p>
    {error && <button onClick={restart}>Consultar novamente</button>}
  </>;
  const inst = data.instrument;
  const texts = inst.textos;
  return <>
    <header><p>{data.company} · {data.cycle}</p>
      {data.mode === 'test' && <strong>Teste isolado</strong>}
      <h1 ref={focusTarget} tabIndex={-1}>{phase === 'done' ? 'Questionário enviado' : 'Questionário sobre o trabalho'}</h1>
    </header>
    {phase === 'intro' && <>
      <div>{texts.abertura.split(/(\[Ler o Termo[^\]]+\])/).map((part, index) => part.startsWith('[Ler o Termo')
        ? <button className={styles.link} key={index} onClick={() => {
            term.current.open = true;
            term.current.querySelector('summary').focus();
          }}>{part.slice(1, -1)}</button> : <RichText key={index} text={part} />)}</div>
      <details ref={term}><summary>{texts.termoTitulo}</summary><RichText text={texts.termo} /></details>
      <ChannelLink channel={data.supportChannel}/>
      <p>{texts.aceite}</p>
      <form onSubmit={(e) => { e.preventDefault(); setPhase('questions'); }}>
        {data.presetSectorId ? <p>Setor: {data.sectors[0]?.name}</p> : data.sectors.length > 0 &&
          <label className={styles.open}>Em qual setor você trabalha?
            <select required value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="">Selecione o setor</option>
              {data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>}
        <button>{texts.botao}</button>
      </form>
    </>}
    {phase === 'questions' && <Questionnaire token={token} instrument={inst} sectorId={data.presetSectorId || sector || null}
      onDone={() => { setPhase('done'); window.scrollTo(0, 0); }} onUnavailable={restart} />}
    {phase === 'done' && <>
      <RichText text={data.closingMessage || texts.apoio} />
      <ChannelLink channel={data.supportChannel}/>
      <button onClick={restart}>Iniciar para outra pessoa</button>
    </>}
  </>;
}

function RichText({ text }) {
  return text.trim().split(/\n\s*\n/).filter(Boolean).map((paragraph, i) => <p key={i} className={styles.copy}>
    {paragraph.split(/(\*\*[^*]+\*\*)/).map((part, j) => part.startsWith('**')
      ? <strong key={j}>{part.slice(2, -2)}</strong> : part)}
  </p>);
}

const perPage = 5;
function Questionnaire({ token, instrument, sectorId, onDone, onUnavailable }) {
  const [key] = useState(() => crypto.randomUUID());
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState({});
  const [origins, setOrigins] = useState({});
  const [open, setOpen] = useState({});
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const heading = useRef(null);
  const submitButton = useRef(null);
  const last = Math.ceil(instrument.itens.length / perPage);
  const items = instrument.itens.slice(page * perPage, (page + 1) * perPage);

  useEffect(() => { heading.current?.focus(); }, [page]);
  useEffect(() => {
    if (error && !busy) submitButton.current?.focus();
  }, [error, busy]);

  function select(item, position) {
    setAnswers({ ...answers, [item.id]: position });
    if (origins[item.id] && instrument.escalas[item.escala][position].valor === 0) {
      const next = { ...origins };
      delete next[item.id];
      setOrigins(next);
    }
  }

  function toggleOrigin(id, origin, checked) {
    const next = { ...origins };
    const current = next[id] || [];
    next[id] = checked ? [...current, origin] : current.filter((value) => value !== origin);
    if (!next[id].length) delete next[id];
    setOrigins(next);
  }

  async function advance(event) {
    event.preventDefault();
    if (page < last) { setPage(page + 1); return; }
    const body = pending ?? JSON.stringify({ key, sectorId, consent: true, answers, open, origins });
    setBusy(true);
    setError('');
    try {
      await surveyRequest(token, '/submissions', { method: 'POST', body });
      onDone();
    } catch (err) {
      if (err.status === 404) { onUnavailable(); return; }
      // A lost acknowledgement can follow a successful write. Replay the same
      // body and key until the server confirms what happened.
      setPending(err.status === 400 || err.status === 413 ? null : body);
      setError(err.status ? err.message : 'Falha de conexão. Tente enviar novamente.');
    } finally { setBusy(false); }
  }

  return <form onSubmit={advance} autoComplete="off">
    <progress aria-label="Progresso do questionário" value={page + 1} max={last + 1}/>
    <h2 ref={heading} tabIndex={-1}>{page === last ? 'Perguntas abertas (opcionais)' :
      `Perguntas ${page * perPage + 1} a ${page * perPage + items.length} de ${instrument.itens.length}`}</h2>
    <fieldset disabled={busy || !!pending} className={styles.group}>
      {items.map((item) => <div key={item.id}>
        {item.antes && <p>{item.antes}</p>}
        <fieldset><legend>{item.texto}</legend>
          <div className={styles.options}>{instrument.escalas[item.escala].map((option, index) => <label className={styles.choice} key={index}>
            <input type="radio" name={item.id} checked={answers[item.id] === index} required onChange={() => select(item, index)} />
            {option.rotulo}
          </label>)}</div>
        </fieldset>
        {item.comp && instrument.escalas[item.escala][answers[item.id]]?.valor > 0 &&
          <fieldset><legend>De quem? (opcional, marque quantas opções desejar)</legend>
            <div className={styles.options}>{item.comp.map((origin) => <label key={origin} className={styles.choice}>
              <input type="checkbox" checked={origins[item.id]?.includes(origin) ?? false}
                onChange={(event) => toggleOrigin(item.id, origin, event.target.checked)} />{origin}
            </label>)}</div>
          </fieldset>}
      </div>)}
      {page === last && <>
        <p>{instrument.abertas_antes}</p>
        {[...instrument.abertas, ...(instrument.adicionais ?? [])].map((q) => <label className={styles.open} key={q.id}>{q.texto}
          <textarea rows="4" maxLength={2000} value={open[q.id] || ''}
            onChange={(event) => setOpen({ ...open, [q.id]: event.target.value })} />
        </label>)}
      </>}
    </fieldset>
    <p role="status">{busy ? 'Enviando…' : error}</p>
    <div className={styles.nav}>
      {page > 0 && <button type="button" disabled={busy || !!pending} onClick={() => setPage(page - 1)}>Voltar</button>}
      <button ref={submitButton} disabled={busy}>{page !== last ? 'Continuar' : pending ? 'Tentar enviar novamente' : 'Enviar questionário'}</button>
    </div>
  </form>;
}
