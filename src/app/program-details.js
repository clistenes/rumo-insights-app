const statuses = { pending: 'Pendente', underway: 'Em andamento', completed: 'Realizada', inapplicable: 'Não se aplica' };

export default function ProgramDetails({doc}){
  return <>
      <h5>{doc.organization} · {doc.cycle}</h5>{doc.showFarol && <p>Método FAROL</p>}
      <p>Início do programa · {doc.start} · Responsável geral · {doc.coordinator}</p>
      <p>Gerado em {doc.generated} · {doc.done} de {doc.total} atividades resolvidas · {doc.version}</p>
      {[...new Set((doc.activities || []).map((a) => a.stage))].map((stage) => <details key={stage}>
        <summary>{stage}</summary>
        {doc.activities.filter((a) => a.stage === stage).map((a,index) => <p key={a.name+index}><strong>{a.name}</strong> · {statuses[a.status]} · {a.responsible}
          {a.due && <> · Prazo {a.due}</>}{a.started && <> · Início {a.started}</>}{a.finished && <> · Conclusão {a.finished}</>}
        </p>)}
      </details>)}
  </>;
}
