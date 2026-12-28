'use client';

import { useEffect, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';
import styles from './assessment-panel.module.css';
import FieldworkPanel from './fieldwork-panel';

const additionalSources = ['Entrevista', 'Observação', 'Grupo de discussão', 'Análise documental'];

export default function ListeningPanel({ base, profile, path, scopes, label, request=demoRequest }) {
  const [open, setOpen] = useState(false);
  return <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{label || 'Escuta qualitativa'}</summary>
    {open && <Listening request={request} key={path} base={base} profile={profile} path={path + '/listening'} scopes={scopes} />}
  </details>;
}

function Listening({ base, profile, path, scopes, request }) {
  const technical = profile.mode === 'reviewer';
  const [rows, setRows] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [sourceTheme, setSourceTheme] = useState(null);
  const sourceButton = useRef(null);

  function inspectSources(event, theme) {
    sourceButton.current = event.currentTarget;
    setSourceTheme({theme});
  }
  function returnToReview() {
    setSourceTheme(null);
    const button = sourceButton.current;
    sourceButton.current = null;
    if (!button?.isConnected) return false;
    button.focus();
    return true;
  }

  useEffect(() => {
    const controller = new AbortController();
    let sequence = 0;
    async function load() {
      const current = ++sequence;
      try {
        const next = await request(base, profile, path, { signal: controller.signal });
        if (!controller.signal.aborted && current === sequence) setRows(next);
      } catch (error) {
        if (!controller.signal.aborted && current === sequence) {
          setRows(null);
          setSourceTheme(null);
          sourceButton.current = null;
          setMessage(error.message);
        }
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [base, profile, path, refresh, request]);

  async function change(row, action, fields = {}) {
    setBusy(true);
    try {
      await request(base, profile, path, { method: 'POST', body: {
        basis: row.basis, fieldVersion: row.fieldVersion, sector: row.sector, theme: row.theme, revision: row.revision, action, ...fields,
      } });
      setMessage({ review: 'Revisão salva. A síntese aguarda liberação.', release: 'Síntese liberada para a cliente.', withhold: 'Liberação retirada.' }[action]);
      return true;
    } catch (error) { setMessage(error.message); return false; }
    finally { setRefresh((n) => n + 1); setBusy(false); }
  }

  return <section>
    <p role="status">{message || (rows === null ? 'Consultando a escuta…' : '')}</p>
    {technical && <FieldworkPanel request={request} base={base} profile={profile} path={path} scopes={scopes}
      selection={sourceTheme} returnToReview={returnToReview} />}
    {rows?.length === 0 && <p>{technical ? 'Nenhum tema com base divulgável neste ciclo.' : 'Nenhuma síntese liberada para consulta.'}</p>}
    {technical && rows?.some(row => row.basis === 'survey') && <p>Nas respostas da coleta, as palavras-chave identificam menções a cada tema. Confira o contexto, inclusive elogios e negações, antes de liberar a síntese.</p>}
    {rows?.map((row) => <article className={styles.card} key={row.basis + row.sector + row.theme}>
      <h5>{row.theme} · {row.scope}</h5>
      {row.basis === 'fieldwork' ? <p>Escuta de campo{technical && <> · {row.people} de {row.fieldParticipants} participantes de campo</>}</p> : <p>{row.people} de {row.writers} pessoas que escreveram mencionaram o tema. O recorte teve {row.completed} questionários concluídos.</p>}
      {row.synthesis && <><p>{row.synthesis}</p><p>Fontes da revisão · {row.sources.join(', ')}</p></>}
      {technical && <>
        <p>{row.needsReview ? 'Fontes de campo atualizadas. Revise a síntese novamente.' : row.released ? 'Síntese liberada' : row.revision ? 'Revisada, aguardando liberação' : 'Aguardando revisão humana'}</p>
        {row.basis === 'fieldwork' && <button type="button" onClick={e => inspectSources(e, row.theme)}>Conferir notas de {row.theme}</button>}
        {profile.canWrite!==false && <Review row={row} busy={busy} change={change} />}
      </>}
    </article>)}
  </section>;
}

function Review({ row, busy, change }) {
  const [draft, setDraft] = useState(null);
  const current = { revision: row.revision, fieldVersion: row.fieldVersion, synthesis: row.synthesis || '', sources: row.sources || [] };
  const values = draft || current;
  const outdated = values.revision !== current.revision || values.fieldVersion !== current.fieldVersion;
  return <><details><summary>Revisar síntese</summary>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (outdated || busy) return;
      if (await change(row, 'review', { synthesis: values.synthesis, sources: values.sources })) setDraft(null);
    }}>
      <label>Síntese para a cliente
        <textarea name="synthesis" required maxLength={2000} disabled={busy} value={values.synthesis}
          onChange={event => setDraft({ ...values, synthesis: event.target.value })} />
      </label>
      {row.basis === 'fieldwork' && <p>Confira o tema e as fontes de campo que acompanharão a síntese · {row.sources.join(', ')}.</p>}
      <p>Descreva o contexto coletivo e as sugestões. Omita nomes, citações literais e detalhes que identifiquem pessoas.</p>
      {row.basis === 'survey' && <fieldset><legend>Outras fontes consideradas na revisão</legend>
        {additionalSources.map((source) => <label key={source}>
          <input type="checkbox" name="source" value={source} disabled={busy} checked={values.sources.includes(source)}
            onChange={event => setDraft({ ...values, sources: event.target.checked
              ? [...values.sources, source] : values.sources.filter(value => value !== source) })} /> {source}
        </label>)}
      </fieldset>}
      {outdated && <>
        <p role="status">A síntese ou suas fontes mudaram durante a edição. Confira a versão atual antes de salvar seu rascunho.</p>
        <button type="button" disabled={busy} onClick={() => setDraft({ ...values, revision: current.revision, fieldVersion: current.fieldVersion })}>
          Conferi a versão atual e quero manter meu rascunho</button>
      </>}
      {draft && <button type="button" disabled={busy} onClick={() => setDraft(null)}>Descartar rascunho e usar a versão atual</button>}
      <button disabled={busy || outdated}>Salvar revisão</button>
    </form>
  </details>
    {row.revision > 0 && !row.needsReview && <button type="button" disabled={busy || Boolean(draft && !row.released)}
      onClick={() => change(row, row.released ? 'withhold' : 'release')}>
      {row.released ? 'Retirar liberação da síntese' : 'Liberar síntese para a cliente'}
    </button>}
  </>;
}
