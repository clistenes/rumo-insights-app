// The directory and saved selection only contain issued documents. Reports
// enter both views once signed and published, and leave them on withdrawal.
const issuedStatus={
  aep:'Original registrado',
  inventory:'Anexo emitido',
  plan:'Extrato emitido',
  evidence:'Evidência registrada',
  technical_report:'Assinado e disponibilizado',
  executive_report:'Assinado e disponibilizado',
  feedback:'Devolutiva emitida',
};

export default function DocumentStatus({kind}){
  return <span className="document-status">Situação · {issuedStatus[kind] || 'Disponível'}</span>;
}
