'use client';

import {compactLimit} from './cycle-options.mjs';
import CyclePicker from './cycle-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AssignmentNotice, RecentUpdates, Structure } from './journey-tools';
import JourneyStages from './journey-stages';
import JourneyMail from './journey-mail';
import ProgramSummary from './program-summary';
import JourneyEvidence from './journey-evidence';
import { EditionNotice } from './journey-editions';
import { HelpPanel } from './help-panel';
import { useModule } from './module-menu';
import { request } from './demo-request';

import AssignmentForm from './journey-assignment-form';
import ActivityForm, {allowJourneyNavigation, statuses} from './journey-activity-form';

function dateLabel(value) {
  return value ? value.split('-').reverse().join('/') : '';
}

export default function JourneyPanel({ base, profile, cycle, path, refresh, label }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [data, setData] = useState(null);
  const [active, setActive] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const panel = useRef(null);
  const [showEvidence,setShowEvidence] = useState(false);
  const activitySelect = useRef(null);
  const [notice, setNotice] = useState('');
  const admin = profile.mode === 'client';
  const member = profile.mode === 'member';
  const editable = admin || (member && (data?.editMode === 'all' || (data?.editMode === 'assigned' && data.assignedToMe.includes(active))));
  const help = useModule("v7help");
  const summary = cycle.journey;
  const url = path + '/journey';

  useEffect(() => {
    function follow() {
      const [module, id, activity] = window.location.hash.slice(1).split('/');
      if (module === 'jornada' && id === cycle.id) {
        setOpen(true); if(activity)setActive(activity);
        window.requestAnimationFrame(() => {panel.current?.focus();panel.current?.scrollIntoView({ block:'start' });});
      }
    }
    follow(); window.addEventListener('hashchange',follow);
    return () => window.removeEventListener('hashchange',follow);
  },[cycle.id]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let sequence = 0;
    function load() {
    const current = ++sequence;
    request(base, profile, url, { signal: controller.signal }).then((next) => {
      if (controller.signal.aborted || current !== sequence) return;
      setData(next);
      setActive((previous) => previous || next.next?.id || next.stages[0].activities[0].id);
    }).catch((err) => { if (!controller.signal.aborted && current === sequence) { setData(null); setError(err.message); } });
    }
    load(); const timer = setInterval(load, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [open, base, profile, url, version]);

  const stage = data?.stages.find((s) => s.activities.some((a) => a.id === active));
  const task = stage?.activities.find((a) => a.id === active);
  useEffect(()=>{
    if (!showEvidence || !open || !task) return;
    const files = panel.current?.querySelector('[data-journey-files]');
    if (!files) return;
    files.open = true;
    const frame = requestAnimationFrame(()=>{
      files.querySelector('summary')?.focus();
      files.scrollIntoView({block:'start'});
      setShowEvidence(false);
    });
    return ()=>cancelAnimationFrame(frame);
  },[showEvidence,open,task]);
  const history = (data?.history || []).filter((h) => h.activity === active);
  async function start() {
    setBusy(true); setError('');
    try {
      await request(base, profile, url + '/start', { method: 'POST' });
      setVersion((n) => n + 1); await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  function goToPreliminary() {
    const target = document.getElementById('preliminary-' + cycle.id);
    if (!target) return;
    target.open = true;
    const button = target.querySelector('summary');
    button.focus(); target.scrollIntoView({ block: 'start' });
  }
  return <section>
    {summary && <p>{label || 'Jornada'} · {summary.done} de {summary.total} atividades resolvidas.
      {summary.next && <> Próxima atividade · {summary.next.name}{summary.next.due && ' · ' + dateLabel(summary.next.due)}</>}
    </p>}
    <button type="button" data-journey-toggle="" aria-expanded={open} onClick={() => {
      setActive(summary?.next?.id || data?.next?.id || data?.stages[0].activities[0].id || ''); setOpen(true);
      if (open) panel.current?.scrollIntoView({ block: 'start' });
    }}>{summary ? 'Continuar Jornada' : 'Abrir Jornada'}</button>
    {(admin || member) && <button type="button" data-area="evidencias" data-label="Evidências e atas"
      onClick={()=>{setOpen(true);setShowEvidence(true);}}>Evidências e atas do ciclo</button>}
    {admin && summary && <button type="button" onClick={() => setPreview(true)}>Resumo do programa</button>}
    {admin && <ProgramSummary base={base} profile={profile} url={url} opened={preview} close={() => setPreview(false)} />}
    {open && <section ref={panel} tabIndex={-1} aria-label="Jornada do ciclo">
      <h5>Jornada · {cycle.name}</h5>{data?.showFarol && <p>Método FAROL</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {data && <>
        <EditionNotice data={data} busy={busy} canAdopt={admin && cycle.status!=='closed'} onAdopt={async body=>{
          setBusy(true);try{await request(base,profile,url+'/edition',{method:'POST',body});setVersion(n=>n+1);}finally{setBusy(false);}
        }}/>
        <RecentUpdates base={base} profile={profile} url={url} />
        <label><input type="checkbox" checked={data.receiveUpdates} disabled={busy} onChange={async (e) => {
          const receive = e.target.checked; setBusy(true);
          try { await request(base,profile,url+'/preference',{method:'POST',body:{receive}}); setNotice('Preferência registrada.'); }
          catch (err) { setError(err.message); }
          finally { setBusy(false); setVersion((n) => n+1); }
        }}/> Quero receber atualizações da Jornada</label>
        {data.startedAt ? <p>Iniciada em {new Date(data.startedAt).toLocaleDateString('pt-BR')} por {data.starter} · {data.done} de {data.total} atividades resolvidas.</p>
          : admin && <button type="button" disabled={busy} onClick={start}>Iniciar Jornada neste ciclo</button>}
        {data.startedAt && <p>Responsável geral · {data.coordinator || 'A definir'}</p>}
        {admin && data.startedAt && <>
          <button type="button" onClick={() => setPreview(true)}>Resumo para o comitê</button>
          <details><summary>Definir responsável geral</summary><form key={data.coordinationRevision} onSubmit={async (e) => {
            e.preventDefault(); const coordinator = new FormData(e.currentTarget).get('coordinator');
            setBusy(true);
            try { await request(base, profile, url + '/coordinator', {method:'POST',body:{coordinator,revision:data.coordinationRevision}});
              setNotice('Responsável geral salvo.'); }
            catch (err) { setError(err.message); }
            finally { setBusy(false); setVersion((n) => n+1); }
          }}>
            <label>Responsável geral pelo programa<input name="coordinator" required maxLength={200} defaultValue={data.coordinator}/></label>
            <button disabled={busy}>Salvar responsável geral</button>
          </form></details>
        </>}
        <JourneyStages tasks={data.stages.flatMap(s=>s.activities.map(a=>({...a,stage:s.name})))}
          current={active} selector={activitySelect} change={setActive}>
        <label>Etapa e atividade<select ref={activitySelect} value={active} onChange={async e=>{const id=e.target.value;if(await allowJourneyNavigation())setActive(id);}}>
          {data.stages.map((s) => <optgroup key={s.name} label={s.name}>
            {s.activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </optgroup>)}
        </select></label>
        {stage && task && <>
          <details><summary>{stage.name} · orientações da etapa</summary>
            <p>{stage.purpose}</p><p>Resultado esperado · {stage.outcome}</p>
            <p>Fundamento do roteiro {data.version} · {stage.basis}</p>
            <p>Exemplo · {stage.example}</p><p>Erro a evitar · {stage.mistake}</p>
          </details>
          {help && <HelpPanel base={base} profile={profile} org={path.split('/')[2]} stage={data.stages.indexOf(stage)+1} label="Materiais desta etapa"/>}
          <h5>{task.name}</h5><p>{task.guide}</p><p>Exemplo de evidência · {task.evidence}</p>
          {!member && task.name === 'Levantar perigos evidentes' && <button type="button" id={'journey-preliminary-' + cycle.id} onClick={goToPreliminary}>Abrir levantamento preliminar</button>}
          {admin && <Structure key={'structure:' + task.id + ':' + data.structureRevision} stage={stage} task={task} revision={data.structureRevision}
            save={async (fields) => {
              await request(base,profile,url+'/structure',{method:'POST',body:fields});
              setActive(fields.activity); setVersion((n) => n+1); await refresh();
            }} />}
          {admin && <AssignmentNotice key={active + ':' + data.accessRevision + ':' + (history[0]?.revision || 0)} cycle={cycle} task={task}
            due={history[0]?.due} responsible={data.assignments.filter((a) => a.activity === active).map((a) => a.name).join(', ') || history[0]?.responsible} />}
          {admin && data.startedAt && <JourneyMail base={base} profile={profile} url={url} activity={active} revision={history[0]?.revision || 0}/>}
          {data.assignments.filter((a) => a.activity === active).map((a) => <p key={a.account}>Pessoa designada · {a.name}</p>)}
          {admin && <Assignments key={'assignments:' + active + ':' + data.accessRevision} base={base} profile={profile} path={path} data={data} task={task}
            changed={() => setVersion((n) => n + 1)} />}
          {editable && <ActivityForm key={task.id + '-' + (history[0]?.revision || 0)} task={task} current={history[0]}
            cache={'rumo.journey.' + profile.token + '.' + cycle.id + '.' + task.id} save={async (fields) => {
              await request(base, profile, url + '/activities', { method: 'POST', body: fields });
              setNotice('Andamento salvo.'); setVersion((n) => n + 1); await refresh();
            }} reload={() => setVersion((n) => n + 1)} />}
          {(admin || member) && <JourneyEvidence key={task.id} base={base} profile={profile} url={url} task={task} stages={data.stages}
            embedded editable={editable} accessRevision={data.accessRevision} selectTask={async id => {
              if(!await allowJourneyNavigation())return;
              setActive(id);
              activitySelect.current?.focus();
            }} />}
          <details><summary>Histórico da atividade ({history.length})</summary>
            {history.map((h, i) => <article key={h.revision}><strong>{statuses[h.status]}{history[i+1]?.status === 'completed' && h.status !== 'completed' ? ' · Reabertura' : ''}</strong>
              <p>Revisão {h.revision} · {h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>
              {h.responsible && <p>Responsável · {h.responsible}</p>}{h.due && <p>Prazo · {dateLabel(h.due)}</p>}
              {h.started && <p>Início · {dateLabel(h.started)}</p>}{h.finished && <p>Conclusão · {dateLabel(h.finished)}</p>}{h.note && <p>{h.note}</p>}
            </article>)}
          </details>
        </>}
        </JourneyStages>
      </>}
      <button type="button" onClick={async () => {if(await allowJourneyNavigation()){setOpen(false);setShowEvidence(false);}}}>Fechar Jornada</button>
    </section>}
  </section>;
}

function Assignments({ base, profile, path, data, task, changed }) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    request(base, profile, path.split('/cycles/')[0] + '/journey-members', { signal: controller.signal })
      .then((members) => { if (!controller.signal.aborted) setPeople(members); })
      .catch((err) => { if (!controller.signal.aborted) setMessage(err.message); });
    return () => controller.abort();
  }, [open, base, profile, path]);
  return <details onToggle={(e) => setOpen(e.currentTarget.open)}><summary>Permissões e designações</summary>
    {message && <p role="status">{message}</p>}
    {open && people && <AssignmentForm key={task.id+'-'+data.accessRevision} members={people} task={task} mode={data.editMode}
      revision={data.accessRevision} assignments={data.assignments} save={async fields=>{
        try{await request(base,profile,path+'/journey/access',{method:'POST',body:fields});changed();}
        catch(err){if(err.status===409)changed();throw err;}
      }}/>}
  </details>;
}

export function MemberJourneys({ base, profile, org, choice, onSelect }) {
  const [cycles, setCycles] = useState([]);
  const [message, setMessage] = useState('');
  const refresh = useCallback(async (signal) => {
    try {
      const list = await request(base, profile, '/organizations/' + org + '/journeys', { signal });
      if (!signal?.aborted) { setCycles(list); setMessage(''); }
    } catch (err) { if (!signal?.aborted) { setCycles([]); setMessage(err.message); } }
  }, [base, profile, org]);
  useEffect(() => {
    const controller = new AbortController(); refresh(controller.signal);
    const timer = setInterval(() => refresh(controller.signal), 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [refresh]);
  const selected = cycles.find(c=>c.id===choice) || cycles[0];
  return <section><h3>Jornadas da empresa</h3>
    {message && <p role="status">{message}</p>}
    {cycles.length>compactLimit && <CyclePicker cycles={cycles} label="Ciclo da Jornada" value={selected.id} onSelect={onSelect}/>}
    {(cycles.length>compactLimit ? [selected] : cycles).map((cycle) => <article key={cycle.id}><h4>{cycle.name}</h4>
      <JourneyPanel base={base} profile={profile} cycle={cycle} path={'/organizations/' + org + '/cycles/' + cycle.id} refresh={refresh} />
    </article>)}
  </section>;
}
