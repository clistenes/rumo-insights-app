'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

const empty={actor:'',action:'',from:'',through:''};
const labels={previous:'Anterior',current:'Novo',reason:'Motivo'};
const valueText=v=>typeof v==='object'?JSON.stringify(v):String(v);

export default function AuditPanel({base,profile,org,request=demoRequest,label='Trilha de auditoria'}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{label}</summary>{open && <Timeline request={request} base={base} profile={profile} org={org}/>}</details>;
}

function Timeline({base,profile,org,request}){
  const [scopes,setScopes]=useState([]);
  const [selected,setSelected]=useState('');
  const [filters,setFilters]=useState(empty);
  const [page,setPage]=useState(1);
  const [view,setView]=useState(null);
  const [message,setMessage]=useState('');
  const [exporting,setExporting]=useState(false);
  const active=org || selected;
  useEffect(()=>{
    if(org)return;
    const c=new AbortController();
    request(base,profile,'/audit/scopes',{signal:c.signal}).then(rows=>{
      if(!c.signal.aborted){setScopes(rows);if(rows.length===1)setSelected(rows[0].id);}
    }).catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,org,request]);
  const qs=new URLSearchParams(filters).toString();
  const path='/organizations/'+active+'/audit';
  useEffect(()=>{
    if(!active)return;
    const c=new AbortController();let sequence=0;
    setView(null);
    async function load(){
      const seq=++sequence;
      try{
        const data=await request(base,profile,path+'?'+qs+'&page='+page,{signal:c.signal});
        if(!c.signal.aborted && seq===sequence){setView(data);setMessage('');}
      }catch(e){if(!c.signal.aborted && seq===sequence){setView(null);setMessage(e.message);}}
    }
    load();window.addEventListener('focus',load);
    return ()=>{c.abort();window.removeEventListener('focus',load);};
  },[base,profile,active,path,qs,page,request]);
  async function download(format){
    setExporting(true);
    try{
      const blob=await request(base,profile,path+'/export/'+format+'?'+qs,{binary:true});
      const href=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=href;a.download='trilha-auditoria.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
    }catch(e){if(e.status===404)setView(null);setMessage(e.message);}finally{setExporting(false);}
  }
  function filter(k,v){setFilters(f=>({...f,[k]:v}));setPage(1);}
  return <>
    {!org && <label>Carteira ou empresa <select value={selected} onChange={e=>{setSelected(e.target.value);setView(null);setPage(1);}}>
      <option value="">Selecione</option>{scopes.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
    {active && <>
      <label>Pessoa responsável <input type="search" value={filters.actor} onChange={e=>filter('actor',e.target.value)} maxLength={150}/></label>
      <label>Ação registrada <input type="search" value={filters.action} onChange={e=>filter('action',e.target.value)} maxLength={100}/></label>
      <label>Data inicial <input type="date" value={filters.from} onChange={e=>filter('from',e.target.value)}/></label>
      <label>Data final <input type="date" value={filters.through} onChange={e=>filter('through',e.target.value)}/></label>
      {Object.values(filters).some(Boolean) && <button onClick={()=>{setFilters(empty);setPage(1);}}>Limpar filtros</button>}
    </>}
    <p role="status">{message}</p>
    {active && view && <><p>{view.total} evento(s) · horário de Fortaleza</p>
      <button disabled={exporting} onClick={()=>download('pdf')}>Exportar eventos filtrados em PDF</button>
      <button disabled={exporting} onClick={()=>download('csv')}>Exportar eventos filtrados em CSV</button>
      {view.items.map(e=><details key={e.key}><summary>{e.at} · {e.actor} · {e.action}</summary>
        <p>{e.type} · {e.resource} · {e.key}</p>{Object.entries(labels).filter(([k])=>e[k]!=null && e[k]!=='').map(([k,label])=>
          <p key={k} style={{overflowWrap:'anywhere'}}>{label} · {valueText(e[k])}</p>)}
      </details>)}
      {view.total>25 && <nav aria-label="Páginas da auditoria"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Anterior</button>
        <span> Página {page} de {Math.ceil(view.total/25)} </span><button disabled={page*25>=view.total} onClick={()=>setPage(p=>p+1)}>Seguinte</button></nav>}
    </>}
  </>;
}
