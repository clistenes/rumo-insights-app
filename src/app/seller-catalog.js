'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

export const offerKinds={evaluation:'Avaliação avulsa',subscription:'Assinatura de gestão',addon:'Adicional',service:'Serviço especializado'};
export const offerUnits={evaluation:'Avaliação',month:'Mês',eligible:'Trabalhador elegível',organization:'Empresa',service:'Serviço',unit:'Unidade'};
export function displayPrice(cents){return cents==null?'Sob consulta':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);}
export function readCents(text){
  const parts=/^(\d{1,14})(?:[,.](\d{1,2}))?$/.exec(text.trim());
  if(!parts)return null;
  const cents=Number(parts[1]+(parts[2] || '').padEnd(2,'0'));
  return Number.isSafeInteger(cents)?cents:null;
}

export default function SellerCatalog({request=demoRequest,base,profile}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Catálogo de ofertas e preços</summary>{open && <Sellers request={request} base={base} profile={profile}/>}
  </details>;
}
function Sellers({request,base,profile}){
  const [sellers,setSellers]=useState([]),[selected,setSelected]=useState(''),[message,setMessage]=useState('');
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,'/commercial/sellers',{signal:c.signal}).then(v=>{if(!c.signal.aborted){setSellers(v);setSelected(v[0]?.id || '');}})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    return ()=>c.abort();
  },[base,profile,request]);
  return <>{sellers.length>1 && <label>Catálogo da organização <select value={selected} onChange={e=>setSelected(e.target.value)}>
    {sellers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
    {selected && <Catalog request={request} key={selected} base={base} profile={profile} seller={selected}/>}
    {message && <p role="alert">{message}</p>}</>;
}
function Catalog({request,base,profile,seller}){
  const [data,setData]=useState(null),[edit,setEdit]=useState(null),[version,setVersion]=useState(0),[message,setMessage]=useState('');
  const path='/commercial/sellers/'+seller+'/offers';
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setData(v);})
      .catch(e=>{if(!c.signal.aborted){setData(null);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,path,version,request]);
  async function save(offer){
    await request(base,profile,path,{method:'POST',body:offer});setEdit(null);setMessage('Oferta registrada.');setVersion(v=>v+1);
  }
  return <>{data && <><h4>{data.name}</h4>
    {!data.offers.length && <p>Nenhuma oferta cadastrada.</p>}
    {data.offers.map(o=><details key={o.id}><summary>{o.history[0].label} · {o.current?'Em vigência':'Fora de vigência'}</summary>
      {o.history.map(v=><p key={v.revision}><strong>{v.label} · versão {v.revision}{o.current===v.revision?' vigente':''}</strong><br/>
        {v.description}<br/>{offerKinds[v.kind]} · {displayPrice(v.cents)} por {offerUnits[v.unit]?.toLowerCase()} ·
        {' '}{v.starts}{v.ends && ' a '+v.ends}{!v.available && ' · Desativada'}</p>)}
      <button onClick={()=>{setEdit({id:o.id,...o.history[0]});setMessage('');}}>Editar oferta</button>
    </details>)}
    <button onClick={()=>{setEdit({id:crypto.randomUUID(),revision:0,available:true});setMessage('');}}>Cadastrar oferta</button>
    {edit && <OfferForm key={edit.id+':'+edit.revision} value={edit} seller={data} save={save} close={()=>setEdit(null)}/>}
  </>}{message && <p role="status">{message}</p>}</>;
}
function OfferForm({value,seller,save,close}){
  const [kind,setKind]=useState(value.kind || 'evaluation'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function submit(e){
    e.preventDefault();const f=new FormData(e.currentTarget);const price=f.get('price').trim();
    const cents=price?readCents(price):null;
    if(price && cents===null){setMessage('Informe o preço em reais, com até duas casas decimais.');return;}
    setBusy(true);
    try{await save({id:value.id,revision:value.revision,label:f.get('label'),description:f.get('description'),kind,unit:f.get('unit'),
      plan:f.get('plan') || null,cents,starts:f.get('starts'),ends:f.get('ends'),available:f.has('available')});}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <form onSubmit={submit}>
    <label>Nome da oferta <input name="label" defaultValue={value.label} required maxLength={150}/></label>
    <label>Descrição da entrega <textarea name="description" defaultValue={value.description} required maxLength={2000}/></label>
    <label>Tipo <select value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(offerKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {seller.kind==='rumo' && ['subscription','evaluation'].includes(kind) && <label>Plano associado <select name="plan" defaultValue={value.plan || ''}>
      <option value="">Sem vínculo</option>{seller.plans.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
    <label>Unidade de cobrança <select name="unit" defaultValue={value.unit || ''} required><option value="">Selecione</option>
      {Object.entries(offerUnits).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Preço em reais (em branco para sob consulta) <input name="price" inputMode="decimal" maxLength={13}
      defaultValue={value.cents==null?'':(value.cents/100).toFixed(2).replace('.',',')}/></label>
    <label>Início da vigência <input name="starts" type="date" defaultValue={value.starts} required/></label>
    <label>Fim da vigência <input name="ends" type="date" defaultValue={value.ends || ''}/></label>
    <label><input type="checkbox" name="available" defaultChecked={value.available}/> Disponível para venda assistida</label>
    <button disabled={busy}>Salvar oferta</button><button type="button" disabled={busy} onClick={close}>Cancelar edição</button>
    {message && <p role="alert">{message}</p>}
  </form>;
}
