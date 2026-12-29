export default function PlanPreview({ details, registerEvidence, busy }) {
  return <details><summary>Ver execuções desta versão</summary>
    <p>Documento de origem · {details.source}</p>
    <p>{details.counts.measures} medidas · {details.counts.executions} execuções · {details.counts.completed} concluídas · {details.counts.overdue} atrasadas · {details.counts.pendingProof} com evidência pendente</p>
    {details.measures.map((m) => <section key={m.id}><h5>{m.title}</h5><p>{m.decision}</p>
      {m.executions.length===0 && <p>Sem execução registrada.</p>}
      {m.executions.map((r,i) => <div key={i}><strong>{r.scope} · {r.status}{r.overdue && ' · Atrasada'}</strong>
        <p>Responsáveis · {r.owners}<br/>Prazo · {r.due.split('-').reverse().join('/')}<br/>Evidência · {r.proof ? 'Registrada' : r.status==='Cancelada'?'Não se aplica':'Pendente'}</p>
        {r.planned && <p>Início previsto · {r.planned.split('-').reverse().join('/')}</p>}
        {r.started && <p>Início efetivo · {r.started.split('-').reverse().join('/')}</p>}
        {r.finished && <p>Conclusão efetiva · {r.finished.split('-').reverse().join('/')}</p>}
        {registerEvidence && r.proof && r.id && <button disabled={busy} onClick={() => registerEvidence(m.id,r.id)}>Guardar evidência desta execução na pasta</button>}
      </div>)}
    </section>)}
  </details>;
}
