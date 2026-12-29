'use client';

import {useEffect,useRef,useState} from 'react';
import {individualJSON} from './individual-request';

const fold=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const origins={journey:'Jornada',plan:'Plano de ação'};

// Use only the links returned by the existing per-cycle endpoints. The server
// authorizes each download again, including after a permission change.
export default function CycleEvidence({base,path,journey,plan,openSource}){
  const [open,setOpen]=useState(false);
  return <details data-area="evidencias" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Evidências e atas do ciclo</summary>
    {open && <EvidenceList key={path} base={base} path={path} journey={journey} plan={plan} openSource={openSource}/>}
  </details>;
}

function EvidenceList({base,path,journey,plan,openSource}){
  const [items,setItems]=useState(null);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [origin,setOrigin]=useState('');
  const [query,setQuery]=useState('');
  const [version,setVersion]=useState(0);
  const inFlight=useRef(null);
  useEffect(()=>{
    const controller=new AbortController();
    const options={signal:controller.signal};
    let revision=0;
    async function load(){
      const current=++revision;
      try{
        const work=path+'/journey',project=path.replace('/dashboard/','/plans/');
        const [files,tasks,projectData]=await Promise.all([
          journey?individualJSON(base,work+'/evidence',options):[],
          journey?individualJSON(base,work,options):null,
          plan?individualJSON(base,project,options):null,
        ]);
        if(controller.signal.aborted||current!==revision)return;
        const activities=new Map(tasks?.activities.map(a=>[a.id,a.name]));
        const all=files.map(file=>({key:'j'+file.id,name:file.name,origin:'journey',author:file.author,at:file.uploadedAt,
          links:file.activities.map(id=>({id,label:activities.get(id)||id})),url:work+'/evidence/'+file.id}));
        for(const row of projectData?.rows||[]){
          if(!row.proof)continue;
          all.push({key:'p'+row.measure+row.id,name:row.proof,origin:'plan',author:row.author,at:row.history?.[0]?.at,
            links:[{id:row.id,measure:row.measure,label:row.title+' · '+row.scope+' · revisão '+row.revision}],
            url:project+'/executions/'+row.measure+'/'+row.id+'/evidence?revision='+row.revision});
        }
        setItems(all.sort((a,b)=>(b.at||'').localeCompare(a.at||'')));setError('');
      }catch(err){
        if(!controller.signal.aborted && current===revision){setItems(null);setError(err.message);}
      }
    }
    load();
    const timer=setInterval(load,15000);
    return ()=>{controller.abort();inFlight.current?.abort();clearInterval(timer);};
  },[base,path,journey,plan,version]);
  async function download(item){
    inFlight.current?.abort();
    const controller=new AbortController();
    inFlight.current=controller;
    setNotice('');
    try{
      const data=await individualJSON(base,item.url,{binary:true,signal:controller.signal});
      if(controller.signal.aborted)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(data);link.download=item.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }catch(err){
      if(!controller.signal.aborted){setItems(null);setNotice(err.message);setVersion(n=>n+1);}
    }
  }
  const selected=items?.filter(file=>(!origin || origin===file.origin) &&
    fold([file.name,file.author,...file.links.map(l=>l.label)].join(' ')).includes(fold(query)));
  return <>
    <p>Consulte os arquivos das atividades e os comprovantes da revisão vigente de cada execução deste ciclo.</p>
    <label>Origem<select value={origin} onChange={e=>setOrigin(e.target.value)}>
      <option value="">Todas as origens</option>
      {journey && <option value="journey">Jornada</option>}{plan && <option value="plan">Plano de ação</option>}
    </select></label>
    <label>Buscar arquivo, autor, atividade, medida ou setor<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <button type="button" className="secondary" onClick={()=>{setOrigin('');setQuery('');setNotice('');}}>Limpar filtros</button>
    <button type="button" className="secondary" onClick={()=>{setVersion(n=>n+1);setNotice('');}}>Atualizar lista</button>
    <p role="status">{error||notice||(!selected?'Consultando evidências…':selected.length?selected.length+' arquivo(s) encontrado(s)':'Nenhum arquivo encontrado.')}</p>
    {selected?.map(file=><article key={file.key}>
      <h5>{file.name}</h5>
      <p>{origins[file.origin]} · {file.author}{file.at && ' · '+new Date(file.at).toLocaleString('pt-BR')}</p>
      <button type="button" onClick={()=>download(file)}>Baixar original</button>
      {file.links.map(link=><button type="button" key={link.id} className="secondary" onClick={()=>openSource(file.origin,link)}>
        {file.origin==='journey'?'Abrir atividade':'Abrir execução'} · {link.label}
      </button>)}
    </article>)}
  </>;
}
