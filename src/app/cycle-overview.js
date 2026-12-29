const statuses = {draft:'em preparação',scheduled:'agendada',open:'em andamento',suspended:'suspensa',expired:'com prazo vencido',closed:'encerrada'};

export function CollectionStatus({cycle, onOpen}) {
  const collection = cycle.collection;
  if (!collection) return null;
  const {eligible, completed, deadline} = collection;
  const percent = eligible ? (completed / eligible).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1}) : null;
  return <section className="card collection">
    <h3>Coleta {statuses[cycle.status]}{cycle.status==='closed' && collection.closedAt && ' em '+new Date(collection.closedAt).toLocaleDateString('pt-BR',{timeZone:'America/Fortaleza'})}</h3>
    <p>{deadline && <>Prazo de resposta · {new Date(deadline).toLocaleDateString('pt-BR',{timeZone:'America/Fortaleza'})} · </>}
      {completed} {completed===1?'questionário concluído':'questionários concluídos'}
      {percent && <> · Adesão geral de {percent}</>}</p>
    {onOpen && ['open','closed','expired','suspended'].includes(cycle.status) &&
      <button type="button" className="secondary" onClick={onOpen}>Ver adesão à coleta</button>}
  </section>;
}

export function InstrumentGuide({value, instrumentLabel='Instrumento', methodLabel='Metodologia'}) {
  if (!value) return null;
  const {name, version, scales, matrix, items} = value;
  return <>
    <details data-area="instrumento" className="card">
      <summary>{instrumentLabel}</summary>
      <h3>{name}</h3>
      <dl className="metrics">
        <div><dt>Versão do ciclo</dt><dd>{version}</dd></div>
        <div><dt>Itens</dt><dd>{items}</dd></div>
        <div><dt>Escalas</dt><dd>{Object.keys(scales).length}</dd></div>
      </dl>
      <h4>Escalas e valores das opções</h4>
      <div className="reference-grid">
        {Object.entries(scales).map(([key, options])=><article key={key}>
          <h5>{key.replaceAll('_',' ')}</h5>
          <ul>{options.map((option,i)=><li key={i}>{option.rotulo} · {option.valor}</li>)}</ul>
        </article>)}
      </div>
    </details>
    {value.method && <details data-area="metodo" className="card">
      <summary>{methodLabel}</summary>
      <div className="reference-grid">
        <article><h3>Instrumento do ciclo</h3><p>{name} · {version}. As perguntas abertas são opcionais e ficam fora do cálculo dos escores.</p></article>
        <article><h3>Pontuação</h3><p>Consulte como o questionário é pontuado. A escala vai de 0 a 100.</p>
          <p><strong>Fator de risco.</strong> Quanto maior a pontuação, menos favorável é o resultado.</p>
          <p><strong>Fator de proteção.</strong> Quanto maior a pontuação, mais favorável é o resultado.</p>
          <p>Os comportamentos ofensivos são avaliados pela ocorrência. Não recebem escore médio.</p></article>
        <article><h3>Proteção de identidade</h3><p>Resultados com menos de cinco pessoas ficam protegidos. Outros recortes também podem ser ocultados para preservar a confidencialidade do grupo restante.</p></article>
        <article><h3>Matriz {matrix} × {matrix}</h3><p>A classificação combina a probabilidade e a severidade. O inventário apresenta os perigos e as medidas de prevenção de cada abrangência liberada.</p></article>
      </div>
    </details>}
  </>;
}
