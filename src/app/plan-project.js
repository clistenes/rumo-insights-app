'use client';

import {useEffect,useRef,useState} from 'react';

const statuses = { planned: 'Planejada', underway: 'Em andamento', completed: 'Concluída', suspended: 'Suspensa', cancelled: 'Cancelada' };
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

export default function PlanProject({access,onChange,decisions,exportRoute,editable=true,target}) {
  const [data, setData] = useState(null);
  const execution=useRef(null);
  const loaded=Boolean(data);
  useEffect(()=>{
    if(!loaded || !target || !execution.current)return;
    execution.current.closest('details').open=true;
    execution.current.focus();
    execution.current.scrollIntoView({block:'center'});
  },[target,loaded]);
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
          {rows.map((row) => <article key={row.id} tabIndex={-1} ref={target?.id===row.id && target.measure===m.id?execution:null}>
            <h5>{row.scope} · {statuses[row.status]}{row.overdue && ' · Atrasada'}</h5>
            <p>{row.mine && 'Atribuída a você · '}Responsáveis · {row.names.join(', ') || 'A definir'} · Prazo · {date(row.due)}</p>
            {row.planned && <p>Início previsto · {date(row.planned)}</p>}{row.started && <p>Início efetivo · {date(row.started)}</p>}
            {row.finished && <p>Conclusão efetiva · {date(row.finished)}</p>}<p>Revisão {row.revision} · {row.author}</p>
            {row.resources && <p>Recursos · {row.resources}</p>}
            {row.status==='completed' && !row.proof && (data.admin || data.mode === 'general' || row.mine) && <p>Pendente de comprovação</p>}
            {row.history?.length>0 && <details><summary>Histórico da execução ({row.history.length})</summary>
              {row.history.map(h=><section key={h.revision}>
                <strong>Revisão {h.revision} · {statuses[h.status]}</strong>
                <p>{h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>
                <p>Responsáveis · {h.owners.join(', ') || 'A definir'} · Prazo · {date(h.due)}</p>
                {h.planned && <p>Início previsto · {date(h.planned)}</p>}
                {h.started && <p>Início efetivo · {date(h.started)}</p>}
                {h.finished && <p>Conclusão efetiva · {date(h.finished)}</p>}
                {h.resources && <p>Recursos · {h.resources}</p>}
                {h.reason && <p>Motivo · {h.reason}</p>}
                {h.proof && <p>Evidência registrada</p>}
              </section>)}
            </details>}
            {row.proof && (data.admin || data.mode === 'general' || row.mine) && <button type="button" onClick={() => download('/executions/' + m.id + '/' + row.id + '/evidence?revision='+row.revision,row.proof)}>Baixar {row.proof}</button>}
            {editable && !data.partnerReadOnly && (data.admin || data.mode === 'general' || row.mine) && <details><summary>Atualizar execução</summary>
              <ExecutionEditor data={data} measure={m.id} row={row} busy={busy} save={save} /></details>}
          </article>)}
        </details>;
      })}
      {data.mandatory.map((m) => <p key={m.id}>Encaminhamento obrigatório · {m.scope} · {m.completed ? 'Concluída' : 'Pendente'} · Prazo {new Date(m.due).toLocaleDateString('pt-BR')}</p>)}
    </>}
  </section>;
}

// Keep the revision being edited stable while the project refreshes in the background.
function ExecutionEditor({row, ...props}){
  const [editing,setEditing]=useState(null);
  const conflict=editing && editing.revision!==row.revision;
  return <>
    {conflict && <p role="alert">A execução mudou durante a edição. Confira seu texto e o histórico antes de carregar a revisão atual.
      <button type="button" disabled={props.busy} onClick={()=>setEditing(null)}>Descartar edição e carregar revisão atual</button></p>}
    <ExecutionForm key={(editing||row).revision} {...props} row={editing||row} conflict={conflict}
      onEdit={()=>setEditing(editing||row)} onSaved={()=>setEditing(null)}/>
  </>;
}

function ExecutionForm({ data, measure, row, busy, save, onEdit, onSaved, conflict }) {
  const key = useRef(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(row?.status || 'planned');
  const [schedule,setSchedule]=useState({planned:row?.planned||'',due:row?.due||''});
  const rescheduled = row && (schedule.planned!==row.planned || schedule.due!==row.due);
  return <form onChange={onEdit} onSubmit={async (event) => {
    event.preventDefault(); if(conflict || busy)return; setError('');
    const form = event.currentTarget;
    const fields = new FormData(form);
    const confirmOther = !data.admin && !row?.mine;
    if (confirmOther && !window.confirm('Esta execução está atribuída a outra pessoa. Registrar a alteração com a sua autoria?')) return;
    key.current ||= crypto.randomUUID();
    const body = { id: row?.id || key.current, measure, revision: row?.revision || 0, status, confirmOther,
      sector: row?.sector || fields.get('sector') || null, accounts: data.admin ? fields.getAll('accounts') : row.accounts,
      reason: fields.get('reason') || '', resources: fields.get('resources') || '',
      planned: fields.get('planned'), due: fields.get('due'), started: fields.get('started'), finished: fields.get('finished') || '' };
    const file = fields.get('attachment');
    if (file?.size) {
      if (file.size > 4194304) { setError('Selecione arquivo de até 4 MiB.'); return; }
      try {
        const text = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
        body.proof = { name:file.name, data:text.split(',')[1] };
      } catch { setError('Não foi possível ler a evidência selecionada.'); return; }
    }
    if (await save('/executions', body)) {
      onSaved?.();
      if (!row) { key.current = null; form.reset(); setStatus('planned'); setSchedule({planned:'',due:''}); }
    }
  }}>
    {!row && <label>Abrangência<select name="sector"><option value="">Empresa toda</option>{data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
    {data.admin && <fieldset><legend>Responsáveis pela execução</legend>{data.candidates.map((p) =>
      <label key={p.id}><input type="checkbox" name="accounts" value={p.id} defaultChecked={row?.accounts.includes(p.id)} />{p.name}</label>)}</fieldset>}
    <label>Situação<select value={status} onChange={(e) => setStatus(e.target.value)}>{Object.entries(statuses).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    {[['planned','Início previsto'],['due','Prazo'],['started','Início efetivo'],['finished','Conclusão efetiva']].map(([k,label]) =>
      <label key={k}>{label}<input name={k} type="date" defaultValue={row?.[k] || ''} disabled={k === 'finished' && status !== 'completed'}
        onChange={k==='planned'||k==='due'?e=>setSchedule({...schedule,[k]:e.target.value}):undefined}
        required={k === 'due' || (k === 'started' && ['underway','completed'].includes(status)) || (k === 'finished' && status === 'completed')} /></label>)}
    <label>Recursos necessários (opcional)<textarea name="resources" maxLength={2000} defaultValue={row?.resources || ''}/></label>
    {row && <label>{rescheduled?'Motivo da reprogramação (obrigatório)':'Motivo da alteração (opcional)'}
      <textarea name="reason" maxLength={2000} required={rescheduled}/></label>}
    <label>Anexar evidência de até 4 MiB<input type="file" name="attachment" /></label>
    <button disabled={busy || conflict}>Salvar execução</button>{error && <p role="alert">{error}</p>}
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
