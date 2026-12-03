const events = {
  'journey.started':'Jornada iniciada', 'journey.activity_updated':'Andamento de atividade registrado',
  'journey.reopened':'Atividade reaberta', 'journey.permissions_changed':'Designação ou permissão atualizada',
  'journey.evidence_linked':'Evidência vinculada', 'journey.structure_updated':'Sequência ou atividade atualizada',
  'journey.coordinator_updated':'Responsável geral atualizado', 'journey.summary_generated':'Resumo do programa gerado',
  'preliminary.recorded':'Levantamento preliminar registrado', 'prevention.decided':'Decisão preventiva registrada',
  'prevention.linked':'Medida vinculada ao ciclo', 'plan.access_changed':'Acesso do Plano atualizado',
  'plan.execution_updated':'Execução do Plano atualizada',
};

export default function JourneyUpdates({updates,error,children}){
  return <section><h5>Atualizações desde seu último acesso</h5>
    {children}
    {error && <p role="alert">{error}</p>}
    {updates?.length === 0 && <p>Nenhuma atualização desde a última consulta.</p>}
    {updates?.map((u,i) => <p key={u.at+i}>{events[u.event] || 'Registro do ciclo atualizado'} · {new Date(u.at).toLocaleString('pt-BR')} · {u.author}</p>)}
  </section>;
}
