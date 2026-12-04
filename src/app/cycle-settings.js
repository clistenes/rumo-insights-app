'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';
import {questionLines} from './cycle-preparation';

export function DraftSettings({ settings, busy, save }) {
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
  'journey.edition_reviewed':'Parecer sobre a edição registrado', 'journey.edition_adopted':'Edição da Jornada adotada',
  'cycle.scope_changed':'Abrangência revisada', 'capacity-declined':'Abertura agendada devolvida à preparação',
  created: 'Ciclo preparado', configured: 'Configuração revisada', open: 'Coleta oficial aberta',
  test: 'Teste iniciado', 'test-ended': 'Teste finalizado', schedule: 'Abertura agendada',
  'scheduled-open': 'Coleta aberta pelo agendamento', 'cancel-schedule': 'Agendamento cancelado',
  'sector-invite': 'Convite de setor gerado', 'rotate-invite': 'Convite coletivo gerado',
  'revoke-invites': 'Convites revogados', suspend: 'Coleta suspensa', resume: 'Coleta retomada',
  extend: 'Prazo prorrogado', close: 'Coleta encerrada',
};

export function CycleHistory({ base, profile, path, revision,request=demoRequest }) {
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
  }, [base, profile, path, opened, revision,request]);

  return <details onToggle={(e) => setOpened(e.currentTarget.open)}>
    <summary>Histórico do ciclo</summary>
    {error ? <p role="status">{error}</p> : !rows ? <p>Consultando histórico…</p> :
      <ol>{rows.map((event, i) => <li key={i}>
        {eventLabels[event.action] ?? event.action} · {new Date(event.at).toLocaleString('pt-BR')}
        {' · '}{event.actor || 'Sistema'}
        {event.details.from && event.details.to && <div>Edição {event.details.from} para {event.details.to}</div>}
        {event.details.previousDeadline && <div>Prazo anterior: {new Date(event.details.previousDeadline).toLocaleString('pt-BR')}</div>}
        {event.details.deadline && <div>Novo prazo: {new Date(event.details.deadline).toLocaleString('pt-BR')}</div>}
      </li>)}</ol>}
  </details>;
}
