'use client';

import {useEffect,useRef,useState} from 'react';

const statuses = { planned: 'Planejada', underway: 'Em andamento', completed: 'Concluída' };
const date = (value) => value ? value.split('-').reverse().join('/') : '';

function executionSummary(rows) {
  if (!rows.length) return 'Sem execuções';
  const count = rows.length === 1 ? '1 execução' : rows.length + ' execuções';
  const sectors = new Set(rows.map(row => row.sector).filter(Boolean)).size;
  if (!sectors) return count + ' · Empresa toda';
  const sectorCount = sectors === 1 ? '1 setor' : sectors + ' setores';
  return rows.some(row => !row.sector)
    ? count + ' · Empresa toda e ' + sectorCount
    : count + ' em ' + sectorCount;
}

export function PlanCounts({ counts }) {
  if (!counts) return null;
  const metrics = [
    ['Medidas', counts.measures], ['Execuções', counts.executions], ['Concluídas', counts.completed],
    ['Atrasadas', counts.overdue], ['Evidência pendente', counts.pendingProof],
  ];
  return <dl className="metrics">{metrics.map(([key,value]) => value != null &&
    <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>;
}

export default function PlanProject({access,onChange,decisions,exportRoute,editable=true}) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let seq = 0;
    function load() {
      const current = ++seq;
      access('', { signal: controller.signal }).then((result) => {
        if (!controller.signal.aborted && current === seq) setData(result);
      }).catch((err) => { if (!controller.signal.aborted && current === seq) { setData(null); setMessage(err.message); } });
    }
    load(); const timer = setInterval(load, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [access,version]);

  async function save(route, body) {
    setBusy(true);
    try {
      await access(route, { method: 'POST', body });
      setMessage('Alteração salva.'); setVersion((v) => v + 1); await onChange?.(); return true;
    } catch (err) { setMessage(err.message); setVersion((v) => v + 1); return false; }
    finally { setBusy(false); }
  }
  async function download(route, name) {
    try {
      const blob = await access(route, { binary: true });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = href; link.download = name; link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (err) { setMessage(err.message); setVersion((n) => n + 1); }
  }
  return <section aria-label="Execuções do plano">
    <p role="status">{message || (!data ? 'Consultando execuções…' : '')}</p>
    {data && <>
      {data.admin && !data.partnerEditor && decisions?.(async()=>{setVersion(v=>v+1);await onChange?.();})}
      <PlanCounts counts={data.summary} />
      {exportRoute && <button type="button" onClick={() => download(exportRoute,'extrato-plano.html')}>Baixar extrato do Plano</button>}
      {editable && data.admin && !data.partnerEditor && <ProjectAccess key={data.revision} data={data} busy={busy} save={save} />}
      {data.measures.map((m) => {
        const rows = data.rows.filter(row => row.measure === m.id);
        return <details key={m.id}><summary>{m.title} · {executionSummary(rows)}</summary>
          {editable && data.admin && !['defer','decline'].includes(m.decision) && <details><summary>Programar execução</summary>
            <ExecutionForm data={data} measure={m.id} busy={busy} save={save} /></details>}
          {rows.map((row) => <article key={row.id}>
            <h5>{row.scope} · {statuses[row.status]}{row.overdue && ' · Atrasada'}</h5>
            <p>{row.mine && 'Atribuída a você · '}Responsáveis · {row.names.join(', ') || 'A definir'} · Prazo · {date(row.due)}</p>
            {row.planned && <p>Início previsto · {date(row.planned)}</p>}{row.started && <p>Início efetivo · {date(row.started)}</p>}
            {row.finished && <p>Conclusão efetiva · {date(row.finished)}</p>}<p>Revisão {row.revision} · {row.author}</p>
            {row.proof && (data.admin || data.mode === 'general' || row.mine) && <button type="button" onClick={() => download('/executions/' + m.id + '/' + row.id + '/evidence',row.proof)}>Baixar {row.proof}</button>}
            {editable && !data.partnerReadOnly && (data.admin || data.mode === 'general' || row.mine) && <details><summary>Atualizar execução</summary>
              <ExecutionForm key={row.revision} data={data} measure={m.id} row={row} busy={busy} save={save} /></details>}
          </article>)}
        </details>;
      })}
      {data.mandatory.map((m) => <p key={m.id}>Encaminhamento obrigatório · {m.scope} · {m.completed ? 'Concluída' : 'Pendente'} · Prazo {new Date(m.due).toLocaleDateString('pt-BR')}</p>)}
    </>}
  </section>;
}

function ExecutionForm({ data, measure, row, busy, save }) {
  const key = useRef(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(row?.status || 'planned');
  return <form onSubmit={async (event) => {
    event.preventDefault(); setError('');
    const form = event.currentTarget;
    const fields = new FormData(form);
    const confirmOther = !data.admin && !row?.mine;
    if (confirmOther && !window.confirm('Esta execução está atribuída a outra pessoa. Registrar a alteração com a sua autoria?')) return;
    key.current ||= crypto.randomUUID();
    const body = { id: row?.id || key.current, measure, revision: row?.revision || 0, status, confirmOther,
      sector: row?.sector || fields.get('sector') || null, accounts: data.admin ? fields.getAll('accounts') : row.accounts,
      planned: fields.get('planned'), due: fields.get('due'), started: fields.get('started'), finished: fields.get('finished') || '' };
    const file = fields.get('attachment');
    if (file?.size) {
      if (file.size > 4194304) { setError('Selecione arquivo de até 4 MiB.'); return; }
      try {
        const text = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
        body.proof = { name:file.name, data:text.split(',')[1] };
      } catch { setError('Não foi possível ler a evidência selecionada.'); return; }
    }
    if (await save('/executions', body) && !row) { key.current = null; form.reset(); setStatus('planned'); }
  }}>
    {!row && <label>Abrangência<select name="sector"><option value="">Empresa toda</option>{data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
    {data.admin && <fieldset><legend>Responsáveis pela execução</legend>{data.candidates.map((p) =>
      <label key={p.id}><input type="checkbox" name="accounts" value={p.id} defaultChecked={row?.accounts.includes(p.id)} />{p.name}</label>)}</fieldset>}
    <label>Situação<select value={status} onChange={(e) => setStatus(e.target.value)}>{Object.entries(statuses).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    {[['planned','Início previsto'],['due','Prazo'],['started','Início efetivo'],['finished','Conclusão efetiva']].map(([k,label]) =>
      <label key={k}>{label}<input name={k} type="date" defaultValue={row?.[k] || ''} disabled={k === 'finished' && status !== 'completed'}
        required={k === 'due' || (k === 'started' && status !== 'planned') || (k === 'finished' && status === 'completed')} /></label>)}
    <label>Anexar evidência de até 4 MiB<input type="file" name="attachment" /></label>
    <button disabled={busy}>Salvar execução</button>{error && <p role="alert">{error}</p>}
  </form>;
}

function ProjectAccess({ data, busy, save }) {
  return <details><summary>Acesso ao Plano e modo de edição</summary><form onSubmit={(event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const members = data.candidates.flatMap((p) => {
      const role = fields.get(p.id); return role ? [{ id:p.id, admin:role === 'admin' }] : [];
    });
    save('/access', { mode:fields.get('mode'), revision:data.revision, members });
  }}>
    <label>Modo de edição<select name="mode" defaultValue={data.mode}><option value="restricted">Administradores e responsáveis pela execução</option><option value="general">Geral com aviso ao editar execução de outra pessoa</option></select></label>
    {data.candidates.map((p) => {
      const member = data.members.find((m) => m.id === p.id);
      return <label key={p.id}>{p.name}<select name={p.id} defaultValue={member ? member.admin ? 'admin' : 'member' : ''}>
        <option value="">Sem concessão adicional</option><option value="member">Acesso ao projeto</option><option value="admin">Administração do projeto</option>
      </select></label>;
    })}
    <button disabled={busy}>Salvar acessos do Plano</button>
  </form></details>;
}
