'use client';

import { useEffect, useState } from 'react';
import { request as demoRequest } from './demo-request';

const audiences = {all:'Todos os perfis da empresa',client_admin:'Administração da cliente',client_monitor:'RH de acompanhamento',
  cycle_reviewer:'Revisão técnica',journey_member:'Responsável da Jornada',partner_consultant:'Consultoria atribuída'};
const states = {draft:'Rascunho',published:'Publicado',retired:'Retirado'};
const emptyContent = {title:'',description:'',transcript:'',language:'pt-BR',version:'',duration:'',url:''};

function Video({ content }) {
  const [playing,setPlaying]=useState(false);
  return <>
    <p>{content.description}</p>
    <p>{content.language} · {content.version}{content.duration && ' · '+content.duration}</p>
    {content.embed && (playing ? <iframe title={content.title} src={content.embed} loading="lazy" referrerPolicy="no-referrer" allowFullScreen/> :
      <button type="button" onClick={()=>setPlaying(true)}>Carregar vídeo externo</button>)}
    {content.url && <p><a href={content.url} target="_blank" rel="noopener noreferrer">Abrir no provedor de vídeo</a></p>}
    <details><summary>Orientação em texto ou transcrição</summary><p style={{whiteSpace:'pre-wrap'}}>{content.transcript}</p></details>
  </>;
}

const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');

export function HelpPanel({base,profile,org,label='Ajuda',stage,request=demoRequest}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}>
    <summary>{label}</summary>
    {open && <HelpList request={request} base={base} profile={profile} org={org} stage={stage}/>}
  </details>;
}
function HelpList({base,profile,org,stage,request}) {
  const [items,setItems]=useState(null);
  const [query,setQuery]=useState('');
  const [message,setMessage]=useState('');
  useEffect(()=>{
    const c=new AbortController();
    let sequence=0;
    async function refresh(){
      const seen=++sequence;
      try{
        const data=await request(base,profile,`/organizations/${org}/help`,{signal:c.signal});
        if(!c.signal.aborted && seen===sequence){setItems(data);setMessage('');}
      }catch(e){if(!c.signal.aborted && seen===sequence){setItems(null);setMessage(e.message);}}
    }
    refresh();window.addEventListener('focus',refresh);
    return ()=>{c.abort();window.removeEventListener('focus',refresh);};
  },[base,profile,org,request]);
  const filtered=items?.filter(i=>(!stage || i.stage===stage) && fold([i.content.title,i.content.description,i.content.transcript,i.module].join(' ')).includes(fold(query)));
  return <>
    {message && <p role="alert">{message}</p>}
    <label>Buscar título, assunto ou módulo <input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {filtered && <p>{filtered.length} {filtered.length===1?'material disponível':'materiais disponíveis'}</p>}
    {filtered?.map(i=><details key={i.id+':'+i.revision}><summary>{i.content.title}</summary><Video content={i.content}/></details>)}
  </>;
}

export function HelpAdmin({base,profile,organizations,request=demoRequest,partner}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}><summary>{partner?'Gerenciar tutoriais desta carteira':'Gestão de tutoriais e vídeos'}</summary>
    {open && <HelpEditor request={request} base={base} profile={profile} partners={organizations.filter(o=>o.kind==='partner')} partner={partner}/>}</details>;
}
function HelpEditor({base,profile,partners,request,partner}){
  const [items,setItems]=useState([]);
  const [modules,setModules]=useState([]);
  const [plans,setPlans]=useState([]);
  const [editing,setEditing]=useState(null);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    const c=new AbortController();const opts={signal:c.signal};
    Promise.all(['/commercial/help','/commercial/modules','/commercial/plans'].map(p=>request(base,profile,p,opts)))
      .then(([items,menu,plans])=>{if(!c.signal.aborted){setItems(items);setModules(menu.modules);setPlans(plans);}})
      .catch(e=>{if(!c.signal.aborted)setStatus(e.message);});
    return ()=>c.abort();
  },[base,profile,reload,request]);
  async function send(body){
    setBusy(true);
    try{await request(base,profile,'/commercial/help',{method:'POST',body});setReload(n=>n+1);setEditing(null);setStatus('Versão registrada.');}
    catch(e){setStatus(e.message);}finally{setBusy(false);}
  }
  return <>
    <p role="status">{status}</p>
    <button onClick={()=>setEditing({id:crypto.randomUUID(),revision:0,category:'operational',audience:'all',content:emptyContent})}>Novo material</button>
    {items.filter(i=>!partner || i.partner===partner.id).map(i=><details key={i.id}><summary>{i.content.title} · {states[i.state]} · revisão {i.revision}</summary>
      <button onClick={()=>setEditing(i)}>Editar material</button>
      {i.state==='draft' && <button disabled={busy} onClick={()=>send({id:i.id,operation:'publish',revision:i.revision})}>Publicar esta versão</button>}
      {i.state!=='retired' && <button disabled={busy} onClick={()=>send({id:i.id,operation:'retire',revision:i.revision})}>Retirar de circulação</button>}
      <Video content={i.content}/>
      <details><summary>Histórico editorial</summary><ol>{i.history.map(h=><li key={h.revision}>Revisão {h.revision} · {states[h.state]} · {h.title} · {h.author} · {new Date(h.at).toLocaleString('pt-BR')}</li>)}</ol></details>
    </details>)}
    {editing && <MaterialForm key={editing.id+':'+editing.revision} item={editing} modules={modules} plans={plans} partners={partners} partner={partner} busy={busy} send={send} cancel={()=>setEditing(null)}/>}
  </>;
}

function MaterialForm({item,modules,plans,partners,partner,send,busy,cancel}) {
  const [kind,setKind]=useState(item.category);
  const c=item.content;
  function submit(e) {
    e.preventDefault();
    const f=Object.fromEntries(new FormData(e.currentTarget));
    const content=Object.fromEntries(Object.keys(emptyContent).map(k=>[k,f[k] || '']));
    send({operation:'save',id:item.id,revision:item.revision,category:kind,plan:f.plan||null,stage:f.stage?Number(f.stage):null,
      module:f.module,audience:f.audience,partner:partner?.id || f.partner || null,content});
  }
  return <form onSubmit={submit}>
    <label>Título <input name="title" required maxLength={160} defaultValue={c.title}/></label>
    <label>Descrição <textarea name="description" required maxLength={2000} defaultValue={c.description}/></label>
    <label>Orientação em texto ou transcrição <textarea name="transcript" required maxLength={16000} defaultValue={c.transcript}/></label>
    <label>Categoria <select value={kind} onChange={e=>setKind(e.target.value)}><option value="operational">Tutorial operacional</option><option value="technical">Material técnico da Jornada</option></select></label>
    {kind==='technical' && <label>Plano contratado <select required name="plan" defaultValue={item.plan||''}><option value="">Selecione</option>
      {plans.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
    <label>Tela relacionada <select name="module" defaultValue={item.module||'v7journey'}>{modules.map(m=><option key={m.code} value={m.code}>{m.label}</option>)}</select></label>
    <label>Etapa da Jornada <select name="stage" defaultValue={item.stage||''}><option value="">Todas as etapas</option>{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    <label>Público <select name="audience" defaultValue={item.audience}>{Object.entries(audiences).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {partner?<p>Carteira da parceira · {partner.name}</p>:<label>Carteira da parceira <select name="partner" defaultValue={item.partner || ''}><option value="">Todas as empresas autorizadas</option>
      {partners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
    <label>Idioma <input name="language" required maxLength={32} defaultValue={c.language}/></label>
    <label>Versão do material <input name="version" required maxLength={100} defaultValue={c.version}/></label>
    <label>Duração <input name="duration" maxLength={32} defaultValue={c.duration}/></label>
    <label>URL do vídeo {kind==='technical'?'no provedor privado autorizado':'no YouTube'} <input name="url" type="url" maxLength={1200} defaultValue={c.url}/></label>
    <button disabled={busy}>Salvar rascunho</button><button type="button" onClick={cancel}>Cancelar</button>
  </form>;
}
