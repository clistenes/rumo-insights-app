'use client';

import {useCallback,useEffect,useEffectEvent,useRef,useState} from 'react';
import {request as demoRequest} from './demo-request';
import {useDeadline} from './use-deadline';
import {usePortabilityDownload} from './use-portability-download';
import {cycleLabels,originalLabels} from './portability-labels.mjs';
import {PlanCounts} from './plan-project';
import styles from './portability.module.css';

export default function PortabilityReturn({request=demoRequest,base,profile,org,canRestore=true}) {
  const [opened,setOpened]=useState(false);
  return <details className={styles.panel} onToggle={e=>{if(e.target===e.currentTarget)setOpened(e.currentTarget.open);}}>
    <summary>Recuperar histórico da empresa</summary>
    {opened && <History key={org+':'+canRestore} canRestore={canRestore} request={request} base={base} profile={profile} path={'/organizations/'+org+'/portability'}/>}
  </details>;
}

function pendingCycles(preview,history) {
  const sources=new Set(history.map(row=>row.source));
  return new Set(preview?.cycles.filter(c=>!c.exists && !sources.has(c.source)));
}

function History({request,base,profile,path,canRestore}) {
  const [history,setHistory]=useState([]);
  const [file,setFile]=useState(null);
  const [preview,setPreview]=useState(null);
  const [selected,setSelected]=useState('');
  const [view,setView]=useState(null);
  const [uploading,setUploading]=useState(false);
  const {download,downloading,cancel}=usePortabilityDownload(request,base,profile);
  const busy=uploading || downloading;
  const [message,setMessage]=useState('');
  const [historyError,setHistoryError]=useState('');
  const [revision,setRevision]=useState(0);
  const checkButton=useRef(null);
  const confirmButton=useRef(null);
  const status=useRef(null);
  const returnFocus=useRef(null);
  useEffect(()=>{
    const target=returnFocus.current;
    if(uploading || !target)return;
    returnFocus.current=null;
    // Leave the user's focus alone if they moved while the ZIP was being checked.
    if(document.activeElement===document.body)target.current?.focus();
  },[uploading,message]);
  const expire=useCallback(()=>{
    if(document.activeElement===confirmButton.current)checkButton.current?.focus();
    setPreview(null);
    setMessage('O prazo da prévia terminou. Confira o pacote novamente.');
  },[]);
  useDeadline(!busy && preview?.expires,expire);
  const refreshHistory=useEffectEvent(rows=>{
    if(selected && !rows.some(row=>row.id===selected)){
      cancel();
      setSelected('');
      setView(null);
    }
    if(preview && !preview.receiptMissing && document.activeElement===confirmButton.current && !pendingCycles(preview,rows).size)
      checkButton.current?.focus();
    setHistory(rows);
  });
  useEffect(()=>{
    let current;
    async function load(){
      current?.abort();
      const c=new AbortController();
      current=c;
      try{
        const rows=await request(base,profile,path+'/history',{signal:c.signal});
        if(c.signal.aborted)return;
        refreshHistory(rows);
        setHistoryError('');
      }catch(e){
        if(c.signal.aborted)return;
        if([401,403,404].includes(e.status))refreshHistory([]);
        setHistoryError(e.message);
      }
    }
    load();
    window.addEventListener('focus',load);
    return ()=>{current.abort();window.removeEventListener('focus',load);};
  },[base,profile,path,revision,request]);
  useEffect(()=>{
    if(!selected)return;
    const c=new AbortController();
    request(base,profile,path+'/history/'+selected,{signal:c.signal}).then(data=>{
      if(!c.signal.aborted)setView(data);
    }).catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,path,selected,request]);
  async function upload(confirm) {
    const focused=confirm && document.activeElement===confirmButton.current;
    setUploading(true);setMessage('');
    if(!confirm)setPreview(null);
    try{
      const result=await request(base,profile,path+(confirm?'/restore/'+preview.id:'/preview'),{method:'POST',body:file});
      if(confirm){
        if(focused)returnFocus.current=status;
        setPreview(null);setMessage('Ciclos recuperados: '+result.added+'. Já existentes: '+result.skipped+'.');
        setRevision(v=>v+1);
      }else setPreview(result);
    }catch(e){
      if(confirm && e.status===404){
        if(focused)returnFocus.current=checkButton;
        setPreview(null);
        setMessage('A prévia está indisponível. Confira o pacote novamente.');
      }else if(confirm && (!e.status || e.status===408 || e.status>=500)){
        // The server may already have saved the cycles. Retry the same preview to obtain its counts.
        setPreview(current=>current && {...current,receiptMissing:true});
        if(focused)returnFocus.current=confirmButton;
        setMessage('Não foi possível confirmar o resultado do envio. Repita a confirmação para consultar o resultado.');
      }else setMessage(e.message);
    }finally{setUploading(false);}
  }
  async function downloadOriginal(button,f){
    try{
      await download(button,path+'/history/'+selected+'/'+view.originals[f.entry],f.name);
    }catch(e){setMessage(e.message);}
  }
  const cycle=view?.cycle;
  const snapshot=cycle?.snapshot;
  const previewLabels=cycleLabels(preview?.cycles || []);
  const pending=pendingCycles(preview,history);
  const historyLabels=cycleLabels(history);
  const fileLabels=originalLabels(cycle?.files || [],snapshot?.executions);
  return <>
    {canRestore && <><label>Pacote de portabilidade <input type="file" accept=".zip,application/zip" disabled={busy}
      onChange={e=>{setFile(e.target.files[0] || null);setPreview(null);setMessage('');}}/></label>
    <button ref={checkButton} type="button" disabled={busy || !file} onClick={()=>upload(false)}>Conferir pacote</button>
    {preview && <section><h4>Prévia da recuperação</h4>
      <ul>{preview.cycles.map((c,i)=><li key={c.source || i} title={c.source}>{previewLabels[i]} · {c.originals} arquivo(s) · {pending.has(c)?'Disponível para recuperar':'Já existe'}</li>)}</ul>
      {pending.size<preview.added && <p role="status">O histórico mudou desde a prévia. {pending.size ? 'Ciclos disponíveis para recuperar: '+pending.size+'.' : 'Todos os ciclos já existem.'}</p>}
      {preview.expires && <p>Prévia válida até {new Date(preview.expires).toLocaleTimeString('pt-BR')}.</p>}
      <button ref={confirmButton} type="button" disabled={busy || (!pending.size && !preview.receiptMissing)} onClick={()=>upload(true)}>
        {preview.receiptMissing?'Repetir confirmação':'Confirmar recuperação'}</button></section>}</>}
    {message && <p role="status" tabIndex={-1} ref={status}>{message}</p>}
    {historyError && <p role="alert">{historyError}</p>}
    {history.length>0 && <label>Ciclo recuperado <select value={selected} onChange={e=>{cancel();setSelected(e.target.value);setView(null);}}>
      <option value="">Selecione</option>{history.map((c,i)=><option key={c.id} value={c.id}>{historyLabels[i]}</option>)}</select></label>}
    {cycle && <section><h4>{cycle.name}</h4>
      <p>Ciclo de origem · {cycle.year} · {cycle.id}</p>
      <p>{snapshot.instrument} · {snapshot.instrumentVersion}{snapshot.method && ' · '+snapshot.method}</p>
      {snapshot.participation && <p>Participação registrada · {snapshot.participation.completed} questionários concluídos · {snapshot.participation.eligible ?? '—'} elegíveis</p>}
      {snapshot.plan && <section><h5>Plano de ação na exportação</h5>
        <PlanCounts counts={{...snapshot.plan,pendingProof:snapshot.plan.pending_proof ?? snapshot.plan.pendingProof}}/>
      </section>}
      {cycle.assessment?.scopes?.map(scope=><details key={scope.id || 'company'}><summary>{scope.name} · {scope.base} respostas válidas</summary>
        {scope.indicators?.map(i=><p key={i.id}>{i.name} · {i.class} · {i.unfavorablePercent}% desfavoráveis</p>)}
        {scope.risks?.map(r=><p key={r.name}>{r.name} · {r.level} · probabilidade {r.probability} × severidade {r.severity}</p>)}
      </details>)}
      {cycle.files.length>0 && <><h5>Originais recuperados</h5><ul>{cycle.files.map((f,i)=><li key={f.entry}>
        <button type="button" disabled={busy} onClick={e=>downloadOriginal(e.currentTarget,f)}>{fileLabels[i]}</button>
        {f.title && f.title!==f.name && <div>{f.title}</div>}
        <div>{f.author} · {new Date(f.at).toLocaleString('pt-BR')} · {f.size} bytes</div>
        <details><summary>Dados do original</summary>
          <p>Caminho no ZIP · <code>{f.entry}</code></p>
          <p>SHA-256 · <code>{f.sha256}</code></p>
        </details>
      </li>)}</ul></>}
    </section>}
  </>;
}
