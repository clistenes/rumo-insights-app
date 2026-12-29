'use client';

import {useState} from 'react';
import {Indicators,MatrixLegend} from './assessment-panel';
import {individualJSON,useRecord} from './individual-request';

const types={D20:'Assédio sexual',D21:'Ameaças de violência',D22:'Violência física',D23:'Assédio moral'};

export default function RehearsalResults({base,path}){
  const {data,message}=useRecord(base,path);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function download(kind,format){
    setBusy(true);setError('');
    try{
      const file=await individualJSON(base,path+'/export/'+kind+'/'+format,{binary:true});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(file);
      a.download='TESTE-'+kind+'-'+data.test+'.'+format;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  if(!data)return <p role="status">{message || 'Consultando a apuração do teste…'}</p>;
  const {view}=data;
  const participation=view.participation;
  return <section className="card" aria-label="Apuração do teste">
    <h4>TESTE · {data.cycle}</h4>
    <p>{data.company} · {data.period} · Método {view.version}</p>
    <p>Estas informações são exclusivas do teste. Baixe os relatórios antes de reiniciar ou abrir a coleta oficial.</p>
    {view.notice && <p><strong>{view.notice}</strong></p>}
    {!participation && !view.notice && <p>Base quantitativa protegida por confidencialidade.</p>}
    {participation && <>
      <p>{participation.eligible} elegíveis · {participation.completed} concluídos · {participation.excluded} excluídos da pontuação · {participation.valid} válidos</p>
      {view.scopes.map(scope=><details key={scope.id || 'company'}>
        <summary>TESTE · {scope.name} · {scope.base} respostas válidas</summary>
        <Indicators rows={scope.indicators} scope={scope.name}/>
        {scope.reports?.map(r=><div key={r.type}>
          <strong>{types[r.type]} · sob apuração</strong>
          {r.protection && <p>{r.protection}</p>}
          {r.origins && <ul>{Object.entries(r.origins).map(([name,count])=><li key={name}>{name} · {count}</li>)}</ul>}
        </div>)}
        {view.matrixLegend && <details><summary>TESTE · Matriz e inventário de riscos</summary>
          <MatrixLegend readOnly rows={view.matrixLegend} scopes={[scope]}/>
          <ul>{scope.risks.map(r=><li key={r.name}>{r.name} · {r.level} · P {r.probability} × S {r.severity} · prevalência {r.prevalence}%{r.underReview && ' · Sob apuração'}</li>)}</ul>
        </details>}
      </details>)}
      {view.actions?.length>0 && <details><summary>TESTE · Plano de ação simulado</summary>
        <p>Estes encaminhamentos não geram tarefas ou avisos oficiais.</p>
        <ul>{view.actions.map(a=><li key={a.type+'-'+a.sector}>{types[a.type]} · {a.scope} · prioridade 1 · 30 dias · até {a.due.split('-').reverse().join('/')}</li>)}</ul>
      </details>}
    </>}
    {data.export && <><h5>TESTE · Relatórios sem validade oficial</h5>
      {['executivo','tecnico'].map(kind=><p key={kind}>
        {['pdf','docx'].map(format=><button key={format} type="button" disabled={busy} onClick={()=>download(kind,format)}>
          Baixar relatório {kind==='tecnico'?'técnico':'executivo'} de teste · {format==='pdf'?'PDF':'Word'}
        </button>)}
      </p>)}
    </>}
    {error && <p role="status">{error}</p>}
  </section>;
}
