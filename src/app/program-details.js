const statuses = { pending: 'Pendente', underway: 'Em andamento', completed: 'Realizada', inapplicable: 'Não se aplica' };

function StageTables({activities,resolved}){
  if(!activities.length)return null;
  return <>
    <h5>{resolved?'Atividades resolvidas':'Próximos passos'}</h5>
    {[...new Set(activities.map(a=>a.stage))].map(stage=><details key={stage}>
      <summary>{stage}</summary>
      <div style={{overflowX:'auto'}}>
        <table aria-label={stage} style={{width:'100%',tableLayout:'fixed',overflowWrap:'anywhere'}}>
          <thead><tr><th scope="col" style={{width:'44%'}}>Atividade</th><th scope="col">Responsável</th><th scope="col">Prazo</th></tr></thead>
          <tbody>{activities.filter(a=>a.stage===stage).map((a,index)=><tr key={a.name+index}>
            <th scope="row">{a.name}<br/>{statuses[a.status]}
              {a.started && <><br/>Início {a.started}</>}{a.finished && <><br/>Conclusão {a.finished}</>}
            </th>
            <td>{a.responsible}</td><td>{a.due || (resolved?'—':'A definir')}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>)}
  </>;
}

export default function ProgramDetails({doc}){
  const activities=doc.activities||[];
  const resolved=a=>['completed','inapplicable'].includes(a.status);
  return <>
    <h5>{doc.organization} · {doc.cycle}</h5>{doc.showFarol && <p>Método FAROL</p>}
    <p>Início do programa · {doc.start} · Responsável geral · {doc.coordinator}</p>
    <p>Gerado em {doc.generated} · {doc.done} de {doc.total} atividades resolvidas · {doc.version}</p>
    <StageTables activities={activities.filter(a=>!resolved(a))}/>
    <StageTables activities={activities.filter(resolved)} resolved/>
  </>;
}
