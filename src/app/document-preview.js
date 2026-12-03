import { ReportPreview } from './report-panel';
import PlanPreview from './plan-preview';

export default function DocumentPreview({ doc }) {
  return <article><h4>{doc.title} · versão {doc.version}</h4>
    <p>{new Date(doc.at).toLocaleString('pt-BR')}</p>
    {doc.details.feedback && <ReportPreview report={doc.details.feedback}/>}
    {doc.details.report && <><p>Assinado · {doc.details.signer} · {doc.details.signedAt}</p><ReportPreview report={doc.details.report}/></>}
    {doc.kind==='plan' && <PlanPreview details={doc.details}/>}
    {doc.kind==='evidence' && <p>Extrato do plano · versão {doc.details.planVersion}<br/>{doc.details.measureTitle} · {doc.details.scope}
      <br/>Responsáveis · {doc.details.owners}<br/>Prazo · {doc.details.due.split('-').reverse().join('/')} · {doc.details.status}</p>}
    {doc.kind==='inventory' && <p>Abrangência · {(doc.details.scopes || []).join(', ')}</p>}
    {doc.kind==='aep' && <p>{doc.details.pathway==='pgr'?'Com PGR':'Dispensa registrada'}</p>}
    {(doc.formats || []).map((f) => <p key={f.format}>{f.name} · {f.size} bytes</p>)}
  </article>;
}
