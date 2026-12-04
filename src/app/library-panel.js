'use client';

import { useEffect, useRef, useState } from 'react';
import { useModule } from './module-menu';
import { request as demoRequest } from './demo-request';

const terms='Autorizo o compartilhamento da medida e dos resultados observados, sem identificação ou associação à minha empresa';
const fields={title:'Título público',risk:'Fator de risco',measure:'Descrição da medida',experience:'Experiência de implementação',difficulties:'Dificuldades',learning:'Aprendizados',observed:'Resultados observados'};
const empty={title:'',risk:'',measure:'',experience:'',difficulties:'',learning:'',observed:''};
const states={offered:'Enviada para curadoria',prepared:'Prévia preparada',authorized:'Prévia autorizada',published:'Publicada',
  withdrawn:'Retirada pela empresa',removal_requested:'Remoção solicitada',removed:'Removida',declined:'Encerrada pela curadoria'};

function TextFields({ content,setContent }){
  return Object.entries(fields).map(([key,label]) => <label key={key}>{label}
    <textarea value={content[key]||''} maxLength={key==='measure'?2000:4000} required={key==='measure'}
      onChange={(e) => setContent({...content,[key]:e.target.value})}/></label>);
}
function Content({ value }){
  return <dl>{Object.entries(fields).filter(([k]) => value?.[k]).map(([k,label]) =>
    <div key={k}><dt>{label}</dt><dd style={{whiteSpace:'pre-wrap'}}>{value[k]}</dd></div>)}</dl>;
}
export default function LibraryPanel({ base,profile,org,label,request=demoRequest,canWrite=true }){
  const [open,setOpen]=useState(false);
  return <details onToggle={(e) => {if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{label || 'Biblioteca colaborativa'}</summary>
    {open && <Library base={base} profile={profile} org={org} request={request} canWrite={canWrite}/>}
  </details>;
}
function Library({ base,profile,org,request,canWrite }){
  const company=profile.mode==='client' && org;
  const curator=profile.mode==='curator';
  const monitoringModule=useModule('v7monitor');
  const canLink=!!monitoringModule || profile.individual;
  const desk=company?'/organizations/'+org+'/library':'/library/curation';
  const [view,setView]=useState(null);
  const [message,setMessage]=useState('');
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  useEffect(() => {
    const c=new AbortController();const opts={signal:c.signal};
    Promise.all([request(base,profile,org?`/organizations/${org}/library/catalog`:'/library/catalog',opts),company||curator?request(base,profile,desk,opts):[],
      company&&canWrite&&canLink?request(base,profile,'/organizations/'+org+'/monitoring',opts).catch(e=>{if(e.status===404)return {measures:[]};throw e;}):{measures:[]}])
      .then(([catalog,rows,monitoring]) => {if(!c.signal.aborted)setView({catalog,rows,measures:monitoring.measures});})
      .catch((e) => {if(!c.signal.aborted){setView(null);setMessage(e.message);}});
    return () => c.abort();
  },[base,profile,org,desk,company,curator,revision,canLink,request,canWrite]);
  async function save(suffix,body){
    setBusy(true);setMessage('');
    try{
      await request(base,profile,desk+suffix,{method:'POST',body});
      setRevision((n) => n+1);setMessage('Registro atualizado.');return true;
    }catch(e){setMessage(e.message);if(e.status===409)setRevision((n) => n+1);return false;}
    finally{setBusy(false);}
  }
  return <section><p role="status">{message}</p>{view && <>
    {company && canWrite && <Offer measures={view.measures} save={save} busy={busy} setMessage={setMessage}/>}
    {(company||curator) && <details><summary>{curator?'Curadoria das contribuições':'Contribuições da empresa'}</summary>
      {view.rows.map((r) => <Contribution key={r.id+'-'+r.revision} row={r} curator={curator} canWrite={canWrite} save={save} busy={busy}/>)}
      {view.rows.length===0 && <p>Nenhuma contribuição registrada.</p>}
    </details>}
    <h4>Experiências publicadas</h4><p>Os resultados descrevem observações de cada experiência.</p>
    {view.catalog.length===0 && <p>Nenhuma experiência publicada.</p>}
    {view.catalog.map((v) => <article key={v.id}><Content value={v.content}/></article>)}
  </>}</section>;
}
function Offer({ measures,save,busy,setMessage }){
  const [id,setID]=useState('');
  const [content,setContent]=useState(empty);
  const [preview,setPreview]=useState(false);
  const [choice,setChoice]=useState('');
  const attempt=useRef(null);
  function reset(){setID('');setContent(empty);setPreview(false);setChoice('');attempt.current=null;}
  async function decide(){
    if(choice==='decline'){reset();setMessage('Contribuição encerrada. O texto ficou neste aparelho.');return;}
    if(choice!=='authorize')return;
    attempt.current ||= crypto.randomUUID();
    if(await save('',{id:attempt.current,measure:id||null,terms,content}))reset();
  }
  return <details><summary>Oferecer uma experiência</summary>
    {!preview?<form onSubmit={(e) => {e.preventDefault();setChoice('');setPreview(true);}}>
      <label>Medida de referência (opcional)<select value={id} onChange={(e) => {setID(e.target.value);setContent({...empty,measure:measures.find((m) => m.id===e.target.value)?.title||''});}}>
        <option value="">Sem vínculo</option>{measures.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
      </select></label>
      <TextFields content={content} setContent={setContent}/><button>Conferir conteúdo antes de decidir</button>
    </form>:<>
      <h4>Conteúdo proposto para reutilização</h4><Content value={content}/>
      <p>A equipe de curadoria da Rumo recebe o texto autorizado para revisar e preparar a versão pública sem identificadores. A origem e o representante ficam no registro restrito.</p>
      <fieldset disabled={busy}><legend>Decisão da empresa</legend>
        <label><input type="radio" checked={choice==='authorize'} onChange={() => setChoice('authorize')}/>{terms}</label>
        <label><input type="radio" checked={choice==='decline'} onChange={() => setChoice('decline')}/>Não desejo compartilhar essas informações</label>
        <button disabled={!choice} onClick={decide}>Confirmar decisão</button>
        <button onClick={() => {setPreview(false);setChoice('');attempt.current=null;}}>Voltar à edição</button>
      </fieldset>
    </>}
  </details>;
}
function Contribution({ row:r,curator,canWrite,save,busy }){
  const [candidate,setCandidate]=useState(r.candidate||r.source);
  const act=(operation,extra={}) => save('/'+r.id,{operation,revision:r.revision,...extra});
  const pending=['offered','prepared','authorized'].includes(r.state);
  return <article><h4>{r.source.measure} · {states[r.state]}</h4>
    <details><summary>Autorização e conteúdo enviado</summary><p>{r.representative} · {new Date(r.authorizedAt).toLocaleString('pt-BR')}</p>
      <p>{r.terms}</p><Content value={r.source}/></details>
    {r.candidate && <><h5>Versão para publicação</h5><Content value={r.candidate}/></>}
    {!curator && canWrite && <>{r.state==='prepared' && <button disabled={busy} onClick={() => act('authorize')}>Autorizar reutilização desta versão</button>}
      {pending && <button disabled={busy} onClick={() => act('withdraw')}>Retirar antes da publicação</button>}
      {r.state==='published' && <button disabled={busy} onClick={() => act('request_removal')}>Solicitar remoção da publicação</button>}</>}
    {curator && pending && <><details><summary>Preparar versão para publicação</summary><form onSubmit={(e) => {
      e.preventDefault();act('prepare',{candidate,material:new FormData(e.currentTarget).get('material')==='yes'});
    }}><TextFields content={candidate} setContent={setCandidate}/>
      <label>Alteração em relação ao texto autorizado<select name="material" defaultValue="" required>
        <option value="">Selecione</option><option value="no">Somente redação ou retirada de identificadores</option><option value="yes">Alteração material · solicitar nova autorização</option>
      </select></label><button disabled={busy}>Guardar prévia</button>
    </form></details>
      {(r.state==='authorized'||(r.state==='prepared'&&!r.material)) && <form onSubmit={(e) => {e.preventDefault();act('publish',{reviewed:true});}}>
        <label><input type="checkbox" required/>Revisei nomes, marcas, contatos e detalhes que possam identificar pessoas ou empresas.</label>
        <button disabled={busy}>Publicar versão revisada</button></form>}
      <button disabled={busy} onClick={() => act('decline')}>Encerrar sem publicar</button>
    </>}
    {curator && ['removal_requested','published'].includes(r.state) && <button disabled={busy} onClick={() => act('remove')}>Remover publicação</button>}
    <details><summary>Histórico da contribuição</summary>{r.history.map((h) => <p key={h.revision}>{states[h.state]} · {h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>)}</details>
  </article>;
}
