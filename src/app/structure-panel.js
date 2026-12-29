'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';
import CompanyProfile from './company-profile';

const names={unit:'Unidade',sector:'Setor',job:'Função',group:'Grupo de exposição'};

export default function StructurePanel({request=demoRequest,base,profile,org}) {
  const [open,setOpen]=useState(false);
  return <>{request!==demoRequest && <CompanyProfile base={base} org={org}/>}
  <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Estrutura e população da empresa</summary>
    {open && <Catalog request={request} base={base} profile={profile} path={'/organizations/'+org+'/structure'}/>}
  </details></>;
}
function Catalog({request,base,profile,path}) {
  const [view,setView]=useState(null),[edit,setEdit]=useState(null),[history,setHistory]=useState(null);
  const [message,setMessage]=useState(''),[version,setVersion]=useState(0),[busy,setBusy]=useState(false);
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(data=>{if(!c.signal.aborted)setView(data);}).catch(e=>{if(!c.signal.aborted){setView(null);setHistory(null);setEdit(null);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,path,version,request]);
  async function save(item){
    setBusy(true);
    try{
      await request(base,profile,path,{method:'POST',body:item});setEdit(null);setHistory(null);setVersion(n=>n+1);setMessage('Cadastro salvo.');
      window.dispatchEvent(new Event('rumo-structure-changed'));
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function showHistory(item){
    try{setHistory({name:item.name,rows:await request(base,profile,path+'/'+item.id)});}catch(e){setMessage(e.message);}
  }
  const byId=Object.fromEntries((view?.items || []).map(v=>[v.id,v.name]));
  return <>{view && <>
    <button onClick={()=>setEdit({id:crypto.randomUUID(),revision:0,kind:'unit'})}>Novo cadastro</button>
    <ul>{view.items.map(i=><li key={i.id}>{names[i.kind]} · {i.name}{i.archived?' · Inativo':''}{i.eligible!=null?' · '+i.eligible+' elegíveis':''}
      {' '}<button onClick={()=>setEdit(i)}>Editar</button> <button onClick={()=>showHistory(i)}>Histórico</button></li>)}</ul>
    {view.overlaps.map(o=><p key={o.left+o.right}>Os grupos {byId[o.left]} e {byId[o.right]} compartilham {o.sectors.map(id=>byId[id]).join(', ')}.</p>)}
    {edit && <Element key={edit.id} item={edit} items={view.items} busy={busy} save={save} cancel={()=>setEdit(null)}/>}
    {history && <section><h4>Histórico de {history.name}</h4><ol>{history.rows.map(v=><li key={v.revision}>
      Revisão {v.revision} · {v.record.name} · {v.record.archived?'Inativo':'Ativo'} · {v.author || 'Registro inicial'} · {new Date(v.at).toLocaleDateString('pt-BR')}</li>)}</ol></section>}
  </>}{message && <p role="status">{message}</p>}</>;
}
function Element({item,items,busy,save,cancel}){
  const [kind,setKind]=useState(item.kind);
  function submit(e){
    e.preventDefault();const f=new FormData(e.currentTarget);
    save({id:item.id,revision:item.revision,name:f.get('name'),kind,archived:f.has('archived'),
      unit:f.get('unit') || null,conditions:f.get('conditions') || '',sectors:f.getAll('sector'),
      responsible:f.get('responsible'),eligible:f.get('eligible')===''?null:Number(f.get('eligible'))});
  }
  return <form onSubmit={submit}>
    <label>Tipo de cadastro <select value={kind} disabled={!!item.name} onChange={e=>setKind(e.target.value)}>
      {Object.entries(names).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
    <label>Nome <input name="name" defaultValue={item.name} required maxLength={200}/></label>
    <label>População elegível <input type="number" name="eligible" defaultValue={item.eligible ?? ''} min="0" max="2147483647"/></label>
    <label>Responsável <input name="responsible" defaultValue={item.responsible || ''} maxLength={200}/></label>
    {kind==='sector' && <label>Unidade <select name="unit" defaultValue={item.unit || ''}><option value="">Sem unidade</option>
      {items.filter(i=>i.kind==='unit' && (!i.archived||i.id===item.unit)).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>}
    {kind==='group' && <><label>Condições reais de trabalho <textarea name="conditions" required maxLength={2000} defaultValue={item.conditions || ''}/></label>
      <fieldset><legend>Setores abrangidos</legend>{items.filter(i=>i.kind==='sector'&&!i.archived).map(i=><label key={i.id}>
        <input type="checkbox" name="sector" value={i.id} defaultChecked={item.sectors?.includes(i.id)}/>{i.name}</label>)}</fieldset></>}
    {item.name && <label><input type="checkbox" name="archived" defaultChecked={item.archived}/> Desativado</label>}
    <button disabled={busy}>Salvar cadastro</button> <button type="button" onClick={cancel}>Cancelar</button>
  </form>;
}

export function ScopeEditor({request=demoRequest,base,profile,org,cycle,save,busy}) {
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}><summary>Revisar abrangência e elegíveis</summary>
    {open && <ScopeForm request={request} key={cycle.draftSettings.revision || 1} base={base} profile={profile} org={org} cycle={cycle} save={save} busy={busy}/>}</details>;
}
function ScopeForm({request,base,profile,org,cycle,save,busy}){
  const [items,setItems]=useState([]);
  const [message,setMessage]=useState('');
  const [kind,setKind]=useState(cycle.draftSettings.scope?.kind || (cycle.sectors.length?'sectors':'company'));
  const [selected,setSelected]=useState(cycle.draftSettings.scope?.ids?.length?cycle.draftSettings.scope.ids:cycle.sectors.map(s=>s.id));
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,'/organizations/'+org+'/structure',{signal:c.signal}).then(v=>{if(!c.signal.aborted)setItems(v.items.filter(i=>!i.archived));})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});return ()=>c.abort();
  },[base,profile,org,request]);
  const sourceKind={units:'unit',groups:'group',sectors:'sector'};
  const sources=items.filter(i=>i.kind===sourceKind[kind]);
  const sectors=items.filter(s=>s.kind==='sector' && (kind==='sectors'?selected.includes(s.id):
    kind==='units'?selected.includes(s.unit):kind==='groups' && sources.some(g=>selected.includes(g.id)&&g.sectors.includes(s.id))));
  function submit(e){
    e.preventDefault();const f=new FormData(e.currentTarget);
    const rows=sectors.map(s=>({id:s.id,eligible:Number(f.get(s.id))}));
    save({kind,ids:kind==='units'||kind==='groups'?selected:[],sectors:rows,
      eligible:kind==='company'?Number(f.get('total')):rows.reduce((sum,s)=>sum+s.eligible,0),revision:cycle.draftSettings.revision || 1});
  }
  return <form onSubmit={submit}>
    <label>Abrangência <select value={kind} onChange={e=>{setKind(e.target.value);setSelected([]);}}>
      <option value="company">Empresa toda</option><option value="sectors">Setores</option>
      <option value="units">Unidades</option><option value="groups">Grupos de exposição</option></select></label>
    {sources.map(s=><label key={s.id}><input type="checkbox" checked={selected.includes(s.id)}
      onChange={e=>setSelected(e.target.checked?[...selected,s.id]:selected.filter(id=>id!==s.id))}/>{s.name}</label>)}
    {kind==='company'?<label>Total de elegíveis <input type="number" name="total" min="1" required defaultValue={cycle.eligible}/></label>:
      <fieldset><legend>Elegíveis por setor, contados uma vez</legend>{sectors.map(s=><label key={s.id}>{s.name}
        <input type="number" name={s.id} required min="1" max="2147483647" defaultValue={cycle.sectors.find(v=>v.id===s.id)?.eligible ?? s.eligible ?? ''}/></label>)}</fieldset>}
    <button disabled={busy || (kind!=='company'&&!sectors.length)}>Salvar abrangência</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
