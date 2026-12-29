'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';
import styles from './directory-panel.module.css';

const states={none:'Sem ciclo disponível',draft:'Em preparação',scheduled:'Agendado',open:'Aberto',
  expired:'Prazo vencido',suspended:'Suspenso',closed:'Encerrado'};
const pageSize=12;
const defaults={q:'',kind:'',state:'',sort:'name',page:1};

export default function DirectoryPanel({base,profile,onSelect,request=demoRequest}){
  const [filters,setFilters]=useState(defaults);
  const [cards,setCards]=useState(false);
  const [view,setView]=useState(null);
  const [error,setError]=useState('');
  function filter(key,value){setFilters(f=>({...f,[key]:value,page:1}));}
  useEffect(()=>{
    const c=new AbortController();let latest=0;
    setView(null);
    async function load(){
      const n=++latest;
      try{
        const qs=new URLSearchParams({...filters,size:String(pageSize)});
        const data=await request(base,profile,'/directory?'+qs,{signal:c.signal});
        if(!c.signal.aborted && latest===n){
          const last=Math.max(1,Math.ceil(data.total/pageSize));
          if(filters.page>last){setFilters(f=>({...f,page:last}));return;}
          setView(data);setError('');
        }
      }catch(e){if(!c.signal.aborted && latest===n){setView(null);setError(e.message);}}
    }
    load();window.addEventListener('focus',load);
    return ()=>{c.abort();window.removeEventListener('focus',load);};
  },[base,profile,filters,request]);
  return <section data-area="home" className={styles.panel} aria-labelledby="directory-heading">
    <h3 id="directory-heading">Carteira de empresas</h3>
    <div className={styles.filters}>
      <label>Buscar nome, CNPJ ou código <input type="search" value={filters.q} maxLength={120} onChange={e=>filter('q',e.target.value)}/></label>
      <label>Vínculo <select value={filters.kind} onChange={e=>filter('kind',e.target.value)}><option value="">Todos</option>
        <option value="direct">Direta</option><option value="partner">Da parceira</option></select></label>
      <label>Situação do ciclo <select value={filters.state} onChange={e=>filter('state',e.target.value)}>
        <option value="">Todas</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Ordenação <select value={filters.sort} onChange={e=>filter('sort',e.target.value)}>
        <option value="name">Nome, A–Z</option><option value="name_desc">Nome, Z–A</option><option value="recent">Ciclo mais recente</option></select></label>
    </div>
    {(filters.q || filters.kind || filters.state || filters.sort!=='name') && <button type="button" onClick={()=>setFilters(defaults)}>Limpar filtros</button>}
    {error && <p role="alert">{error}</p>}
    {view && <>
      <dl className="metrics">
        <div><dt>Empresas</dt><dd>{view.companies}</dd></div>
        <div><dt>Clientes de parceiras</dt><dd>{view.partners}</dd></div>
        {view.activeSubscriptions!=null && <div><dt>Assinaturas vigentes consultáveis</dt><dd>{view.activeSubscriptions}</dd></div>}
        {view.completed!=null && <div><dt>Questionários oficiais finalizados</dt><dd>{view.completed}</dd></div>}
      </dl>
      {view.protected>0 && <p>{view.protected} cliente(s) de marca própria incluída(s) somente nos totais.</p>}
      {view.total===0 ? <p>Nenhuma empresa identificável para os filtros deste perfil.</p> :
        <><button type="button" onClick={()=>setCards(v=>!v)}>{cards?'Mostrar tabela':'Mostrar cartões'}</button>
          {cards ? <div className={styles.cards}>{view.items.map(o=><article key={o.id}>
            <h4>{o.name}</h4>{o.document && <p>{o.document}</p>}<p>{o.kind==='direct'?'Direta':'Da parceira'} · {states[o.state]}</p>
            {o.plan && <p>Plano {o.plan}</p>}{o.completed!=null && <p>{o.completed} questionários finalizados</p>}
            {onSelect && <button onClick={()=>onSelect(o.id)}>Selecionar empresa</button>}
          </article>)}</div> : <div className={styles.scroll}><table><thead><tr><th>Empresa</th><th>Vínculo</th><th>Ciclo</th><th>Plano</th>
            {view.completed!=null && <th>Finalizados</th>}{onSelect && <th>Seleção</th>}</tr></thead><tbody>
            {view.items.map(o=><tr key={o.id}><td>{o.name}{o.document && <small>{o.document}</small>}</td>
              <td>{o.kind==='direct'?'Direta':'Da parceira'}</td><td>{states[o.state]}</td><td>{o.plan||'—'}</td>
              {view.completed!=null && <td>{o.completed??'—'}</td>}{onSelect && <td><button onClick={()=>onSelect(o.id)}>Selecionar</button></td>}</tr>)}
          </tbody></table></div>}
          <nav aria-label="Páginas da carteira" className={styles.pagination}>
            <button disabled={filters.page<=1} onClick={()=>setFilters(f=>({...f,page:f.page-1}))}>Anterior</button>
            <span>Página {filters.page} de {Math.ceil(view.total/pageSize)}</span>
            <button disabled={filters.page*pageSize>=view.total} onClick={()=>setFilters(f=>({...f,page:f.page+1}))}>Seguinte</button>
          </nav>
        </>}
    </>}
  </section>;
}
