'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ModulePanels, useModule } from './module-menu';
import {openCycleResults} from './results-desk';
import {ScopeEditor} from './structure-panel';
import ExecutionPlan, { PlanCounts } from './execution-plan';
import FeedbackPanel from './feedback-panel';
import ReportPanel from './report-panel';
import DocumentsPanel from './documents-panel';
import PreventionPanel from './prevention-panel';
import CycleRequests from './cycle-requests';
import ReevaluationPanel from './reevaluation-panel';
import JourneyPanel from './journey-panel';
import PreliminaryPanel from './preliminary-panel';
import { QRCodeSVG } from 'qrcode.react';
import { request } from './demo-request';
import styles from './cycle-panel.module.css';

const statusLabels = {
  draft: 'Em preparação', scheduled: 'Agendada', open: 'Aberta', suspended: 'Suspensa', expired: 'Prazo vencido', closed: 'Encerrada',
};
const actions = {
  'revoke-invites': 'Revogar convites', 'cancel-schedule': 'Cancelar agendamento', open: 'Abrir coleta oficial', test: 'Iniciar teste', suspend: 'Suspender', resume: 'Retomar',
  close: 'Encerrar', 'rotate-invite': 'Substituir convite',
};

export default function CyclePanel({ base, profile, org,label }) {
  const audit=useModule("auditoria");
  const structure=useModule("empresa");
  const path = `/organizations/${org}/cycles`;
  const manage = profile.mode === 'client';
  const [cycles, setCycles] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [monitorAccounts, setMonitorAccounts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [invite, setInvite] = useState(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const latest = useRef(0);
  const refresh = useCallback(async (signal) => {
    const sequence = ++latest.current;
    try {
      const rows = await request(base, profile, path, { signal });
      if (!signal?.aborted && sequence === latest.current) {
        setCycles(rows);
        setError('');
      }
    } catch (err) {
      if (!signal?.aborted && sequence === latest.current) {
        setCycles([]);
        setInvite(null);
        setError(err.message);
      }
    }
  }, [base, profile, path]);

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    // RH acompanha a adesão mesmo quando outra aba recolhe as respostas.
    const timer = window.setInterval(() => refresh(controller.signal), 15000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function send(target, body, success, form) {
    setBusy(true);
    setMessage('');
    setError('');
    let saved = false;
    try {
      const result = await request(base, profile, target, { method: 'POST', body });
      form?.reset();
      if (result?.token) {
        const url = new URL('/coleta', window.location.origin);
        url.hash = result.token;
        setInvite({ id: result.id, url: url.href, sectorId: body?.sectorId });
      }
      if (target.endsWith('/revoke-invites') || target.endsWith('/cancel-schedule')) setInvite(null);
      setHistoryRevision((revision) => revision + 1);
      saved = true;
      window.dispatchEvent(new Event('rumo-cycle-changed'));
      setMessage(success);
    } catch (err) {
      setMessage(err.message);
    } finally {
      await refresh();
      setBusy(false);
    }
    return saved;
  }

  useEffect(() => {
    if (!manage) return;
    const controller = new AbortController();
    const load=()=>Promise.all(['sectors', 'monitors'].map((route) =>
      request(base, profile, `/organizations/${org}/${route}`, { signal: controller.signal })
    )).then(([rows, accounts]) => {
      if (!controller.signal.aborted) {
        setSectors(rows);
        setMonitorAccounts(accounts);
      }
    }).catch((err) => { if (!controller.signal.aborted) setMessage(err.message); });
    load();
    window.addEventListener('rumo-structure-changed',load);
    return ()=>{controller.abort();window.removeEventListener('rumo-structure-changed',load);};
  }, [base, profile, org, manage]);

  function create(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    fields.deadline = new Date(fields.deadline).toISOString();
    fields.eligible = Number(fields.eligible);
    fields.matrixSize = Number(fields.matrixSize);
    fields.additionalQuestions = questionLines(fields.additionalQuestions);
    fields.sectors = [];
    for (const sector of sectors) {
      const count = Number(fields[sector.id]);
      if (count > 0) fields.sectors.push({ id: sector.id, eligible: count });
      delete fields[sector.id];
    }
    if (fields.sectors.length && fields.eligible !== fields.sectors.reduce((n, s) => n + s.eligible, 0)) {
      setMessage('A soma dos elegíveis por setor deve coincidir com o total do ciclo.');
      return;
    }
    send(path, fields, 'Ciclo em preparação.', event.currentTarget);
  }

  function change(cycle, action) {
    const confirmations = {
      'revoke-invites': 'Revogar todos os convites deste ciclo, inclusive os setoriais?',
      'cancel-schedule': 'Cancelar a abertura agendada e revogar o convite antecipado?',
      open: 'Abrir a coleta oficial? O teste ativo será encerrado.',
      test: 'Iniciar um teste vazio? Qualquer teste ativo deste ciclo será encerrado.',
      suspend: 'Suspender o recebimento de respostas?',
      close: 'Encerrar a coleta definitivamente?',
      'rotate-invite': 'Gerar outro convite e revogar o anterior?',
    };
    if (confirmations[action] && !window.confirm(confirmations[action])) return;
    send(`${path}/${cycle.id}/${action}`, undefined, 'Ciclo atualizado.');
  }

  return (
    <section className={styles.panel} aria-labelledby="cycles-heading">
      <h3 id="cycles-heading">{label || 'Ciclos e adesão'}</h3>
      {(manage || profile.mode==='consultant') && <CycleRequests base={base} profile={profile} org={org}/>}
      {manage && <details>
        <summary>Preparar novo ciclo</summary>
        <form onSubmit={create}>
          <label>Nome do ciclo<input name="name" required maxLength={150} /></label>
          <label>Finalidade<input name="purpose" required maxLength={500} /></label>
          <label>Pessoas elegíveis na empresa<input type="number" name="eligible" required min="1" max="2147483647" /></label>
          {sectors.length > 0 && <fieldset><legend>Distribuição por setor (opcional)</legend>
            <p>Para coleta por setor, distribua o total de elegíveis entre os setores participantes.</p>
            {sectors.map((s) => <label key={s.id}>{s.name}<input type="number" name={s.id} min="0" max="2147483647" /></label>)}
          </fieldset>}
          <label>Prazo da coleta<input type="datetime-local" name="deadline" required /></label>
          <label>Matriz de risco<select name="matrixSize"><option value="4">4 × 4</option><option value="5">5 × 5</option></select></label>
          <label>Perguntas complementares (opcionais, uma por linha)<textarea name="additionalQuestions" rows="3" /></label>
          <label>Mensagem final personalizada (opcional)<textarea name="closingMessage" maxLength={1000} /></label>
          <button disabled={busy}>Criar ciclo</button>
        </form>
      </details>}
      <button type="button" disabled={busy} onClick={() => refresh()}>Atualizar adesão</button>
      <p role="status">{busy ? 'Salvando…' : error || message}</p>
      {!error && cycles.length === 0 && <p>Nenhum ciclo disponível.</p>}
      {cycles.map((cycle) => {
        const active = cycle.status === 'open';
        const draft = cycle.status === 'draft';
        const commands = [];
        if (draft && cycle.mode === 'official') commands.push('test', 'open');
        if (cycle.status === 'scheduled') commands.push('rotate-invite', 'cancel-schedule');
        if (['open', 'scheduled', 'suspended'].includes(cycle.status)) commands.push('revoke-invites');
        if (active) commands.push('rotate-invite', 'suspend');
        if (cycle.status === 'suspended') commands.push('resume');
        if (['open', 'expired', 'suspended'].includes(cycle.status)) commands.push('close');
        return <article key={cycle.id} className={styles.cycle}>
          <h4>{cycle.name}{cycle.mode === 'test' ? ' · Teste isolado' : ' · Oficial'}</h4>
          <p>{cycle.purpose}</p>
          {manage && overlaps(cycle, cycles) && <p>Há sobreposição de período e abrangência com outro ciclo da empresa. Confira a finalidade e a população elegível.</p>}
          {cycle.openedAt && <p>Abertura efetiva em {new Date(cycle.openedAt).toLocaleString('pt-BR')}</p>}
          {cycle.closedAt && <p>Encerramento em {new Date(cycle.closedAt).toLocaleString('pt-BR')}</p>}
          {cycle.scheduledStart && <p>Abertura prevista em {new Date(cycle.scheduledStart).toLocaleString('pt-BR')}</p>}
          <p>{statusLabels[cycle.status] ?? cycle.status}{cycle.deadline && ` · Prazo ${new Date(cycle.deadline).toLocaleString('pt-BR')}`}</p>
          <p><strong>{cycle.completed}</strong> concluídos{cycle.eligible != null && ` de ${cycle.eligible} elegíveis`}
            {cycle.eligible > 0 && ` (${(100 * cycle.completed / cycle.eligible).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`}
          </p>
          {cycle.mode==='official' && cycle.openedAt && (manage || profile.mode==='monitor') && <button type="button" onClick={()=>openCycleResults(org,cycle.id,'participation')}>Ver adesão à coleta</button>}
          {cycle.mode==='official' && cycle.status==='closed' && profile.mode!=='monitor' && <ReevaluationPanel base={base} profile={profile} url={path+'/'+cycle.id+'/reevaluation'}/>}
          {cycle.mode === 'official' && profile.mode !== 'monitor' && <ModulePanels panels={{
            v7journey: label => <JourneyPanel label={label} base={base} cycle={cycle} profile={profile} path={`${path}/${cycle.id}`} refresh={async()=>{await refresh();window.dispatchEvent(new Event('rumo-cycle-changed'));}}/>,
            relatorio: () => profile.mode!=='consultant' && cycle.status==='closed' && <><FeedbackPanel base={base} profile={profile} path={`${path}/${cycle.id}`}/>
              {profile.mode==='reviewer' && <ReportPanel base={base} profile={profile} path={`${path}/${cycle.id}`}/>}</>,
            fiscal: label => profile.mode!=='consultant' && <DocumentsPanel label={label} base={base} profile={profile} path={`${path}/${cycle.id}`}/>,
            plano: label => profile.mode==='consultant' ? <PartnerExecutions label={label} base={base} profile={profile} path={`${path}/${cycle.id}`}/> : manage && <>{cycle.plan && <PlanCounts counts={cycle.plan}/>}<PreventionPanel label={label} refresh={refresh} base={base} profile={profile} cycle={cycle} path={`${path}/${cycle.id}`}/></>,
            inventario: label => <PreliminaryPanel label={label} base={base} profile={profile} cycleId={cycle.id} path={`${path}/${cycle.id}/preliminary`}/>,
            resultados: label => <button type="button" onClick={()=>openCycleResults(org,cycle.id,'survey')}>{label}</button>
          }}/>}
          {manage && <>
            {audit && <CycleHistory revision={historyRevision} base={base} profile={profile} path={`${path}/${cycle.id}/history`} />}
            <div className={styles.actions}>{commands.map((action) => <button type="button" key={action} disabled={busy}
              onClick={() => change(cycle, action)}>{actions[action]}</button>)}</div>
            {(active || cycle.status === 'scheduled') && invite?.id === cycle.id && <div className={styles.invite}>
              <label>{invite.sectorId ? `Convite de ${cycle.sectors.find((s) => s.id === invite.sectorId)?.name}` : 'Convite coletivo'}<input readOnly value={invite.url} onFocus={(e) => e.target.select()} /></label>
              <QRCodeSVG value={invite.url} size={164} marginSize={4} title="QR Code do convite de coleta" />
              <a href={invite.url} target="_blank" rel="noreferrer">Abrir questionário</a>
            </div>}
            {cycle.mode === 'official' && !draft && cycle.status !== 'scheduled' &&
              <details><summary>Acesso do RH de acompanhamento</summary>
                {cycle.monitors.map((m) => <p key={m.id}>{m.name}{' '}
                  <button type="button" disabled={busy} onClick={() => {
                    if (window.confirm(`Retirar de ${m.name} a consulta deste ciclo?`)) {
                      send(`${path}/${cycle.id}/monitor`, { accountId: m.id, revoke: true }, 'Acesso revogado.');
                    }
                  }}>Revogar acesso</button></p>)}
                {monitorAccounts.some((m) => !cycle.monitors.some((current) => current.id === m.id)) ?
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const accountId = new FormData(e.currentTarget).get('accountId');
                    send(`${path}/${cycle.id}/monitor`, { accountId }, 'Acesso de acompanhamento concedido.');
                  }}>
                    <label>Conta do RH<select name="accountId" required defaultValue="">
                      <option value="" disabled>Selecione a pessoa</option>
                      {monitorAccounts.filter((m) => !cycle.monitors.some((current) => current.id === m.id))
                        .map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select></label>
                    <button disabled={busy}>Conceder acesso a este ciclo</button>
                  </form> : !cycle.monitors.length && <p>Nenhuma conta de acompanhamento disponível nesta empresa.</p>}
              </details>}
            {draft && structure && cycle.draftSettings && <ScopeEditor base={base} profile={profile} org={org} cycle={cycle} busy={busy}
              save={value=>send(path+'/'+cycle.id+'/scope',value,'Abrangência atualizada.')}/>}
            {draft && cycle.draftSettings && <DraftSettings settings={cycle.draftSettings} busy={busy}
              save={(values) => send(`${path}/${cycle.id}/configure`, values, 'Configuração do rascunho atualizada.')} />}
            {draft && <details><summary>Agendar abertura</summary>
              <form onSubmit={(e) => {
                e.preventDefault();
                const start = new Date(new FormData(e.currentTarget).get('start')).toISOString();
                send(`${path}/${cycle.id}/schedule`, { start }, 'Abertura agendada.', e.currentTarget);
              }}>
                <label>Abrir em<input type="datetime-local" name="start" required /></label>
                <button disabled={busy}>Agendar coleta</button>
              </form>
            </details>}
            {active && cycle.sectors.length > 0 && <details><summary>Convite com setor predefinido</summary>
              <form onSubmit={(event) => {
                event.preventDefault();
                const sectorId = new FormData(event.currentTarget).get('sectorId');
                if (window.confirm('Gerar um convite e substituir o link anterior deste setor?')) {
                  send(`${path}/${cycle.id}/sector-invite`, { sectorId }, 'Convite do setor gerado.');
                }
              }}>
                <label>Setor<select name="sectorId">{cycle.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                <button disabled={busy}>Gerar convite do setor</button>
              </form>
            </details>}
            {cycle.status !== 'closed' && <details><summary>Prorrogar prazo</summary>
              <form onSubmit={(event) => {
                event.preventDefault();
                const value = new FormData(event.currentTarget).get('deadline');
                send(`${path}/${cycle.id}/extend`, { deadline: new Date(value).toISOString() }, 'Prazo prorrogado.', event.currentTarget);
              }}>
                <label>Novo prazo<input type="datetime-local" name="deadline" required /></label>
                <button disabled={busy}>Salvar prazo</button>
              </form>
            </details>}
          </>}
        </article>;
      })}
    </section>
  );
}

function overlaps(cycle, cycles) {
  if (cycle.mode !== 'official' || cycle.status === 'closed' || cycle.status === 'expired') return false;
  const start = Date.parse(cycle.scheduledStart || cycle.createdAt);
  return cycles.some((other) => {
    if (other.id === cycle.id || other.mode !== 'official' || ['closed', 'expired'].includes(other.status)) return false;
    if (Date.parse(other.scheduledStart || other.createdAt) >= Date.parse(cycle.deadline) ||
        start >= Date.parse(other.deadline)) return false;
    return !cycle.sectors.length || !other.sectors.length ||
      cycle.sectors.some((s) => other.sectors.some((o) => o.id === s.id));
  });
}

function questionLines(value) {
  return value.split('\n').map((q) => q.trim()).filter(Boolean);
}

function DraftSettings({ settings, busy, save }) {
  const [draft, setDraft] = useState(null);
  function edit() {
    setDraft({
      revision: settings.revision ?? 1,
      target: settings.participationTarget ?? '',
      closingMessage: settings.closingMessage ?? '',
      questions: (settings.additionalQuestions ?? []).map((q) => q.texto).join('\n'),
    });
  }
  if (!draft) return <button type="button" disabled={busy} onClick={edit}>Editar configuração do questionário</button>;
  return <form onSubmit={async (event) => {
    event.preventDefault();
    const saved = await save({ revision: draft.revision, closingMessage: draft.closingMessage,
      additionalQuestions: questionLines(draft.questions),participationTarget:draft.target===''?null:Number(draft.target),clearTarget:draft.target==='' });
    if (saved) setDraft(null);
  }}>
    <label>Perguntas complementares (opcionais, uma por linha)
      <textarea rows="3" value={draft.questions}
        onChange={(e) => setDraft({ ...draft, questions: e.target.value })} />
    </label>
    <label>Meta de participação, se definida (%) <input type="number" min="1" max="100" value={draft.target} onChange={e=>setDraft({...draft,target:e.target.value})}/></label>
    <label>Mensagem final personalizada
      <textarea maxLength={2000} value={draft.closingMessage}
        onChange={(e) => setDraft({ ...draft, closingMessage: e.target.value })} />
    </label>
    {draft.revision !== (settings.revision ?? 1) && <p role="status">
      Outra sessão salvou uma revisão. Seu texto continua acima.{' '}
      <button type="button" onClick={edit}>Carregar revisão salva</button>
    </p>}
    <button disabled={busy || draft.revision !== (settings.revision ?? 1)}>Salvar configuração</button>
    <button type="button" disabled={busy} onClick={() => setDraft(null)}>Cancelar edição</button>
  </form>;
}

const eventLabels = {
  'journey.started': 'Jornada iniciada', 'journey.activity_updated': 'Andamento registrado', 'journey.reopened': 'Atividade reaberta',
  'preliminary.recorded': 'Perigo preliminar registrado',
  'assessment.released': 'Produto liberado', 'assessment.withheld': 'Liberação retirada', 'matrix.reviewed': 'Revisão técnica registrada',
  'report_action.updated': 'Medida de encaminhamento registrada', 'report_action.completed': 'Encaminhamento concluído com evidência',
  created: 'Ciclo preparado', configured: 'Configuração revisada', open: 'Coleta oficial aberta',
  test: 'Teste iniciado', 'test-ended': 'Teste finalizado', schedule: 'Abertura agendada',
  'scheduled-open': 'Coleta aberta pelo agendamento', 'cancel-schedule': 'Agendamento cancelado',
  'sector-invite': 'Convite de setor gerado', 'rotate-invite': 'Convite coletivo gerado',
  'revoke-invites': 'Convites revogados', suspend: 'Coleta suspensa', resume: 'Coleta retomada',
  extend: 'Prazo prorrogado', close: 'Coleta encerrada',
};

function CycleHistory({ base, profile, path, revision }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    setRows(null);
    setError('');
    request(base, profile, path, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setRows(data); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [base, profile, path, opened, revision]);

  return <details onToggle={(e) => setOpened(e.currentTarget.open)}>
    <summary>Histórico do ciclo</summary>
    {error ? <p role="status">{error}</p> : !rows ? <p>Consultando histórico…</p> :
      <ol>{rows.map((event, i) => <li key={i}>
        {eventLabels[event.action] ?? event.action} · {new Date(event.at).toLocaleString('pt-BR')}
        {' · '}{event.actor || 'Sistema'}
        {event.details.previousDeadline && <div>Prazo anterior: {new Date(event.details.previousDeadline).toLocaleString('pt-BR')}</div>}
        {event.details.deadline && <div>Novo prazo: {new Date(event.details.deadline).toLocaleString('pt-BR')}</div>}
      </li>)}</ol>}
  </details>;
}

function PartnerExecutions({label,...props}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{label}</summary>{open && <ExecutionPlan {...props}/>}</details>;
}
