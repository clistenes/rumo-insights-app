'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {individualJSON} from './individual-request';
import styles from './company-profile.module.css';

export default function CompanyProfile({base,org}){
  const [opened,setOpened]=useState(false);
  return <details data-area="empresa" onToggle={e=>{
    if(e.target===e.currentTarget && e.currentTarget.open)setOpened(true);
  }}>
    <summary>Empresa e campos</summary>
    {opened && <Editor key={org} base={base} path={'/auth/organizations/'+org+'/profile'}/>}
  </details>;
}

function Editor({base,path}){
  const [view,setView]=useState(null),[fields,setFields]=useState(null);
  const [complete,setComplete]=useState(false),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[notice,setNotice]=useState('');
  const [dirty,setDirty]=useState(false),[version,setVersion]=useState(0);
  const latest=useRef(null),inFlight=useRef(null);
  const [conflict,setConflict]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    individualJSON(base,path,{signal:controller.signal}).then(data=>{
      if(controller.signal.aborted)return;
      latest.current=data;
      setView(data);
      setFields(data.draft || data.record);
      setNotice(data.draft?'Rascunho recuperado. Confira os dados antes de salvar.':'');
      setError('');setDirty(false);
      setConflict(Boolean(data.draft && data.draftBase!==data.revision));
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[base,path,version]);

  const write=useCallback(async (operation,record)=>{
    const {revision,draftRevision}=latest.current;
    const data=await individualJSON(base,path,{method:'POST',body:{operation,record,revision,draftRevision}});
    latest.current=data;
    setView(data);
    if(operation==='draft'){
      setNotice('Rascunho guardado para sua conta.');
    }else{
      setFields(data.record);setConflict(false);
      setNotice(operation==='save'?'Cadastro salvo.':'Rascunho descartado.');
      if(operation==='save')window.dispatchEvent(new Event('rumo-company-changed'));
    }
  },[base,path]);
  function failure(e){
    setError(e.message);setNotice('');
    if(e.status===409)setConflict(true);
  }
  // Serialize autosave and confirmation so a late draft cannot undo a publication.
  useEffect(()=>{
    if(!dirty || busy || conflict || !view?.editable)return;
    const timer=setTimeout(()=>{
      if(inFlight.current)return;
      setDirty(false);
      const saving=write('draft',fields);
      inFlight.current=saving;
      saving.catch(failure).finally(()=>{inFlight.current=null;});
    },850);
    return ()=>clearTimeout(timer);
  },[dirty,fields,busy,conflict,view,write]);

  async function submit(operation){
    if(operation==='discard' && !window.confirm('Descartar o rascunho e restaurar os dados publicados?'))return;
    setBusy(true);setError('');setDirty(false);
    try{
      await inFlight.current;
      await write(operation,fields);
    }catch(e){failure(e);}finally{setBusy(false);}
  }
  function reload(){
    if(fields && !window.confirm('Recarregar a versão do servidor? Alterações ainda não guardadas serão perdidas.'))return;
    setView(null);setFields(null);setDirty(false);setVersion(v=>v+1);
  }
  if(!fields)return error?<><p role="alert">{error}</p><button onClick={reload}>Tentar novamente</button></>:<p role="status">Consultando cadastro…</p>;
  function change(key,value){
    setFields(old=>({...old,[key]:value}));setDirty(true);setNotice('');setError('');
  }
  function input(key,title,props={}){
    return <label>{title}<input value={fields[key]??''} maxLength={200} {...props}
      onChange={e=>change(key,key==='workers'?(e.target.value===''?null:Number(e.target.value)):e.target.value)}/></label>;
  }
  function options(key,title,choices){
    return <label>{title}<select value={fields[key]??''} onChange={e=>change(key,key==='matrix'?Number(e.target.value):e.target.value)}>
      {Object.entries(choices).map(([code,label])=><option key={code} value={code}>{label}</option>)}
    </select></label>;
  }
  const stale=conflict && view.draft && view.draftBase!==view.revision;
  return <section className={styles.profile}>
    <p>Atualize os dados da empresa e configure os campos usados na coleta e nos filtros.</p>
    <div className={styles.actions} role="group" aria-label="Detalhamento do cadastro">
      <button type="button" className={complete?'secondary':''} aria-pressed={!complete} onClick={()=>setComplete(false)}>Cadastro simples</button>
      <button type="button" className={complete?'':'secondary'} aria-pressed={complete} onClick={()=>setComplete(true)}>Cadastro completo</button>
    </div>
    <p>{complete?'Inclui porte, população, responsáveis e canal interno.':'Inclui identificação e preferências para os novos ciclos. Os dados complementares são preservados.'}</p>
    {!view.editable && <p>Cadastro disponível para consulta.</p>}
    {conflict && <div role="alert">
      {stale?<><p>Outra pessoa publicou uma revisão mais recente. Confira a versão atual antes de retomar a edição.</p>
        <details><summary>Conferir cadastro publicado</summary>
          <p>{view.record.name} · {view.record.document} · CNAE {view.record.cnae}</p></details>
        <button onClick={()=>submit('discard')} disabled={busy || !view.editable}>Usar versão publicada</button>
        <button onClick={()=>setConflict(false)} disabled={busy || !view.editable}>Revisar meu rascunho</button></>:
        <button onClick={reload}>Recarregar cadastro</button>}
    </div>}
    <form onSubmit={e=>{e.preventDefault();submit('save');}}>
      <fieldset disabled={!view.editable || busy || conflict}>
        <legend>Dados da empresa</legend>
        <div className={styles.grid}>
          {input('name','Razão social',{required:true})}
          {input('document','CNPJ',{required:true,maxLength:18,placeholder:'00.000.000/0000-00'})}
          {input('cnae','CNAE principal',{required:true,maxLength:9,placeholder:'0000-0/00'})}
          {options('matrix','Matriz de risco para novos ciclos',{4:'4 × 4',5:'5 × 5'})}
          {options('pathway','Enquadramento informado',{unknown:'A confirmar',pgr:'Com PGR',dispensa:'Dispensa de PGR informada'})}
        </div>
        <p>A matriz dos ciclos existentes permanece igual. Confirme o enquadramento e seu fundamento em Documentos NR-1 de cada ciclo.</p>
        <p>Cadastre os setores e a população em <strong>Estrutura e população da empresa</strong>. A logomarca tem cadastro próprio.</p>
        {complete && <>
          <h4>Atividade e população</h4>
          <div className={styles.grid}>
            {input('tradeName','Nome fantasia')}
            {input('secondary','Outros CNAEs, separados por vírgula',{maxLength:1000})}
            {options('size','Porte',{'':'A confirmar',me:'Microempresa (ME)',epp:'Empresa de pequeno porte (EPP)',other:'Demais empresas'})}
            {input('location','Cidade e UF')}
            {input('workers','Número de trabalhadores',{type:'number',min:0,max:2147483647})}
            {options('riskGrade','Grau de risco informado (NR-4)',{'':'A confirmar',1:'1',2:'2',3:'3',4:'4'})}
          </div>
          <label>Fundamento do grau de risco informado<textarea value={fields.riskBasis || ''} maxLength={1000}
            required={Boolean(fields.riskGrade)} onChange={e=>change('riskBasis',e.target.value)}/></label>
          <h4>Responsáveis</h4>
          <p>Os nomes informados identificam as responsabilidades. A autorização para assinar relatórios é registrada separadamente.</p>
          <div className={styles.grid}>
            {options('mode','Modo de uso',{'':'A confirmar',consultancy:'Consultoria Rumo',company:'Aplicação e gestão pela empresa'})}
            {input('technician','Responsável técnico pela avaliação')}
            {input('registration','Conselho e número de registro')}
            {input('responsible','Responsável pelo PGR ou AEP na empresa')}
            {input('position','Cargo')}
            {input('reportsOwner','Responsável por apurar relatos na empresa')}
          </div>
          <label>Canal de denúncia da empresa para consulta interna<textarea value={fields.channel || ''} maxLength={1000}
            onChange={e=>change('channel',e.target.value)}/></label>
          <label><input type="checkbox" checked={Boolean(fields.cipa)} onChange={e=>change('cipa',e.target.checked)}/> A empresa tem CIPA</label>
        </>}
        {view.editable && <div className={styles.actions}>
          <button>Salvar cadastro</button>
          <button type="button" className="secondary" onClick={()=>submit('draft')}>Guardar rascunho</button>
          <button type="button" className="secondary" onClick={()=>submit('discard')}>Descartar rascunho</button>
        </div>}
      </fieldset>
    </form>
    <p role="status">{busy?'Salvando…':dirty?'Alterações pendentes.':notice}</p>
    {error && <p role="alert">{error}</p>}
    {view.history.length>0 && <details><summary>Histórico do cadastro</summary><ol>{view.history.map(item=>
      <li key={item.revision}>Revisão {item.revision} · {item.author} · {new Date(item.at).toLocaleString('pt-BR')}</li>)}</ol></details>}
  </section>;
}
