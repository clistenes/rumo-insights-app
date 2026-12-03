'use client';

import { useEffect, useState } from 'react';
import {useJourneyVisitIds} from './module-menu';
import { request } from './demo-request';

const events = {
  'journey.started':'Jornada iniciada', 'journey.activity_updated':'Andamento de atividade registrado',
  'journey.reopened':'Atividade reaberta', 'journey.permissions_changed':'Designação ou permissão atualizada',
  'journey.evidence_linked':'Evidência vinculada', 'journey.structure_updated':'Sequência ou atividade atualizada',
  'journey.coordinator_updated':'Responsável geral atualizado', 'journey.summary_generated':'Resumo do programa gerado',
  'preliminary.recorded':'Levantamento preliminar registrado', 'prevention.decided':'Decisão preventiva registrada',
  'prevention.linked':'Medida vinculada ao ciclo', 'plan.access_changed':'Acesso do Plano atualizado',
  'plan.execution_updated':'Execução do Plano atualizada',
};

export function RecentUpdates({ base, profile, url }) {
  const visits=useJourneyVisitIds();
  const [updates, setUpdates] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const id = visits?.get(url) || crypto.randomUUID();
    visits?.set(url,id);
    request(base,profile,url + '/visit',{method:'POST',body:{id},signal:controller.signal})
      .then((rows) => { if (!controller.signal.aborted) setUpdates(rows); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  },[base,profile,url,visits]);
  return <section><h5>Atualizações desde seu último acesso</h5>
    {error && <p role="alert">{error}</p>}
    {updates?.length === 0 && <p>Nenhuma atualização desde a última consulta.</p>}
    {updates?.map((u,i) => <p key={u.at+i}>{events[u.event] || 'Registro do ciclo atualizado'} · {new Date(u.at).toLocaleString('pt-BR')} · {u.author}</p>)}
  </section>;
}

export {default as Structure} from './journey-structure';

export function AssignmentNotice({ cycle, task, due, responsible }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  function prepare() {
    const link = new URL(window.location.href); link.hash = 'jornada/' + cycle.id + '/' + task.id;
    setText([responsible && 'Para ' + responsible, 'Atividade · '+task.name, 'Ciclo · '+cycle.name,
      due && 'Prazo · '+due.split('-').reverse().join('/'), link.href].filter(Boolean).join('\n')); setMessage('');
  }
  return <details><summary>Aviso de designação</summary>
    <button type="button" onClick={prepare}>Preparar aviso com link da atividade</button>
    {text && <><label>Mensagem para o canal da equipe<textarea readOnly value={text}/></label>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(text); setMessage('Aviso copiado.'); }
        catch { setMessage('Selecione a mensagem para copiá-la.'); }
      }}>Copiar aviso</button></>}
    {message && <p role="status">{message}</p>}
  </details>;
}
