'use client';

import {useEffect,useRef,useState} from 'react';

const models={executive:'Executivo',detailed:'Detalhado'};
const labels={executive:'Comparativo executivo',detailed:'Comparativo detalhado'};
const percent=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:2});

function Findings({metrics,edit}){
  const wanted=new Set(edit.selection);
  return <div>
    <h5>{edit.title}</h5>
    <p style={{whiteSpace:'pre-wrap'}}>{edit.analysis}</p>
    {metrics.map((m,i)=>wanted.has(i) && <p key={i}><strong>{m.scopeName} · {m.name}</strong><br/>
      {percent(m.from)}% → {percent(m.to)}% · {m.change>0?'+':''}{percent(m.change)} p.p.</p>)}
    {edit.next && <p style={{whiteSpace:'pre-wrap'}}>{edit.next}</p>}
  </div>;
}

export default function ComparisonReports({request,base,profile,path,view}){
  const [history,setHistory]=useState(null);
  const [edit,setEdit]=useState(()=>({model:'executive',title:labels.executive,analysis:'',next:'',
    selection:view.metrics.map((m,i)=>m.scope===''?i:null).filter(i=>i!==null)}));
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  const [dirty,setDirty]=useState(false);
  const pending=useRef(null);
  const endpoint=path+'/reports';
  useEffect(()=>{
    const controller=new AbortController();
    request(base,profile,endpoint,{signal:controller.signal}).then(data=>{
      if(!controller.signal.aborted)setHistory(data);
    }).catch(error=>{
      if(!controller.signal.aborted){setHistory(null);setMessage(error.message);}
    });
    return ()=>controller.abort();
  },[base,profile,request,endpoint,version]);
  function update(values){
    pending.current=null;setDirty(true);setMessage('');
    setEdit(current=>({...current,...values}));
  }
  async function publish(e){
    e.preventDefault();
    if(!edit.selection.length){setMessage('Selecione pelo menos um indicador.');return;}
    setBusy(true);
    try{
      pending.current ||= crypto.randomUUID();
      await request(base,profile,endpoint,{method:'POST',body:{id:pending.current,basis:view.basis,revision:view.history[0].revision,edit}});
      pending.current=null;setDirty(false);setMessage('Versão emitida. Confira os documentos no histórico.');
      setVersion(n=>n+1);
    }catch(err){
      setMessage(err.message);
      if([403,404,409].includes(err.status))setHistory(null);
    }finally{setBusy(false);}
  }
  async function download(doc,format){
    setBusy(true);
    try{
      const file=await request(base,profile,endpoint+'/'+doc.id+'/'+format,{binary:true});
      const link=document.createElement('a');
      link.href=URL.createObjectURL(file);link.download='comparativo-v'+doc.version+'.'+format;link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }catch(err){
      setMessage(err.message);
      if([403,404].includes(err.status))setHistory(null);
    }finally{setBusy(false);}
  }
  return <details>
    <summary>Relatórios comparativos</summary>
    <p role="status">{message}</p>
    {view.canPublish && history && <form onSubmit={publish}>
      <fieldset disabled={busy}><legend>Personalizar relatório</legend>
        <p>A plataforma preenche os valores da comparação. Edite a análise e escolha os indicadores. O modelo detalhado também inclui o parecer e o critério de leitura.</p>
        <label>Modelo<select value={edit.model} onChange={e=>update({model:e.target.value,
          title:edit.title===labels[edit.model]?labels[e.target.value]:edit.title})}>
          {Object.entries(models).map(([code,label])=><option key={code} value={code}>{label}</option>)}
        </select></label>
        <label>Título<input value={edit.title} required maxLength={160} onChange={e=>update({title:e.target.value})}/></label>
        <details><summary>Indicadores no relatório ({edit.selection.length} de {view.metrics.length})</summary>
          <button type="button" className="secondary" onClick={()=>update({selection:view.metrics.map((_,i)=>i)})}>Selecionar todos</button>
          <button type="button" className="secondary" onClick={()=>update({selection:[]})}>Limpar seleção</button>
          {view.metrics.map((m,i)=><label key={i}>
            <input type="checkbox" checked={edit.selection.includes(i)}
              onChange={e=>update({selection:e.target.checked?[...edit.selection,i]:edit.selection.filter(n=>n!==i)})}/>
            {m.scopeName} · {m.group} · {m.name}
          </label>)}
        </details>
        <label>Análise da equipe<textarea value={edit.analysis} required maxLength={12000} onChange={e=>update({analysis:e.target.value})}/></label>
        <label>Próximos passos<textarea value={edit.next} maxLength={4000} onChange={e=>update({next:e.target.value})}/></label>
        <details><summary>Conferir redação e indicadores</summary>
          {edit.model==='detailed' && <p>Parecer · {view.history[0].rationale}</p>}
          <Findings metrics={view.metrics} edit={edit}/>
        </details>
        <button>Emitir Word, PDF e PowerPoint</button>
      </fieldset>
    </form>}
    {history && <><h5>Histórico de versões</h5>
      {!history.length && <p>Nenhuma versão emitida para esta comparação.</p>}
      {history.map(doc=><article key={doc.id}>
        <strong>{doc.edit.title} · {models[doc.edit.model]} · versão {doc.version}</strong>
        <p>{doc.author} · {new Date(doc.at).toLocaleString('pt-BR')} · Parecer {doc.revision}</p>
        {view.canPublish && <button type="button" disabled={busy} onClick={()=>{
          if(!dirty || window.confirm('Substituir a redação em edição pelos dados desta versão?'))update(doc.edit);
        }}>Reutilizar em nova versão</button>}
        {['docx','pdf','pptx'].map(format=><button type="button" disabled={busy} key={format} onClick={()=>download(doc,format)}>Baixar {format.toUpperCase()}</button>)}
      </article>)}
    </>}
  </details>;
}
