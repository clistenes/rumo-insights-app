'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

function day(value){return value?.split('-').reverse().join('/');}

export default function ReevaluationPanel({request=demoRequest,base,profile,url}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Reavaliação do ciclo</summary>{open && <Schedule request={request} base={base} profile={profile} url={url}/>}
  </details>;
}
function Schedule({request,base,profile,url}){
  const [view,setView]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,url,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setView(v);})
      .catch(e=>{if(!c.signal.aborted){setView(null);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,url,version,request]);
  const current=view?.history[0];
  async function save(e){
    e.preventDefault();const data=new FormData(e.currentTarget);
    setBusy(true);
    try{
      await request(base,profile,url,{method:'POST',body:{due:data.get('due'),reason:data.get('reason'),revision:current?.revision || 0}});
      setMessage('Agendamento atualizado.');setVersion(v=>v+1);
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <>{view && <>
    <p>{current?.due?'Próxima avaliação prevista para '+day(current.due)+'.':'Data da próxima avaliação a definir.'}</p>
    {view.edit && <form key={current?.revision || 0} onSubmit={save}>
      <label>Próxima avaliação <input type="date" name="due" defaultValue={current?current.due || '':view.suggested} required={!current?.due}/></label>
      <p>{current?.due?'Para retirar o agendamento, apague a data e registre o motivo.':'A sugestão considera dois anos após o encerramento da coleta.'}</p>
      <label>Justificativa <input name="reason" required maxLength={600}/></label>
      <button disabled={busy}>Salvar agendamento</button>
    </form>}
    {!!view.history.length && <details><summary>Histórico do agendamento</summary><ol>{view.history.map(row=><li key={row.revision}>
      {day(row.due) || 'Agendamento retirado'} · {row.reason} · {row.author} · {new Date(row.at).toLocaleDateString('pt-BR')}</li>)}</ol></details>}
  </>}{message && <p role="status">{message}</p>}</>;
}
