'use client';

import {useEffect,useRef,useState} from 'react';
import {request as demoRequest} from './demo-request';
import {displayPrice,readCents,offerUnits} from './seller-catalog';

const states={offered:'Apresentada',accepted:'Aceita',declined:'Recusada',withdrawn:'Retirada'};
export default function AssistedQuotes({request=demoRequest,base,profile,org}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Propostas comerciais</summary>{open && <Quotes request={request} key={org} base={base} profile={profile} org={org}/>}
  </details>;
}
function Quotes({request,base,profile,org}){
  const [desk,setDesk]=useState(null),[version,setVersion]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const path='/organizations/'+org+'/quotes';
  useEffect(()=>{
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setDesk(v);})
      .catch(e=>{if(!c.signal.aborted){setDesk(null);setError(e.message);}});
    return ()=>c.abort();
  },[base,profile,path,version,request]);
  async function decide(id,state){
    setBusy(true);
    try{await request(base,profile,path+'/'+id,{method:'POST',body:{state}});setError('Decisão registrada.');setVersion(v=>v+1);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <>{desk && <>
    {desk.offers.length>0 && <QuoteForm request={request} base={base} profile={profile} path={path} offers={desk.offers} saved={()=>setVersion(v=>v+1)}/>}
    {!desk.quotes.length && <p>Nenhuma proposta apresentada.</p>}
    {desk.quotes.map(q=><details key={q.id}><summary>{q.reference} · {states[q.state]}</summary>
      <p>{q.sellerName} · válida até {q.valid.split('-').reverse().join('/')} · protocolo {q.id}</p>
      <ul>{q.lines.map((l,i)=><li key={i}>{l.label} · versão {l.revision}<br/>{l.quantity} × {displayPrice(l.cents)} por {offerUnits[l.unit]?.toLowerCase()}
        {l.discount>0 && ' · desconto '+displayPrice(l.discount)} · {displayPrice(l.total)}</li>)}</ul>
      <p><strong>Total · {displayPrice(q.lines.reduce((n,l)=>n+l.total,0))}</strong></p>
      {desk.owner && q.canDecide && <><button disabled={busy} onClick={()=>decide(q.id,'accepted')}>Aceitar proposta</button>
        <button disabled={busy} onClick={()=>decide(q.id,'declined')}>Recusar proposta</button></>}
      {q.canWithdraw && <button disabled={busy} onClick={()=>decide(q.id,'withdrawn')}>Retirar proposta</button>}
    </details>)}
    <button disabled={busy} onClick={()=>setVersion(v=>v+1)}>Atualizar propostas</button>
  </>}{error && <p role="status">{error}</p>}</>;
}

function QuoteForm({request,base,profile,path,offers,saved}){
  const [items,setItems]=useState([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const protocol=useRef('');
  const selected=items.map(id=>offers.find(o=>o.id===id)).filter(Boolean);
  function choose(e){
    const value=e.target.value;
    if(value){setItems(prev=>[...prev,value]);protocol.current='';}
    e.target.value='';
  }
  async function submit(e){
    e.preventDefault();const form=e.currentTarget,f=new FormData(form);
    if(!selected.length || selected.length!==items.length){setMessage('Selecione ofertas vigentes.');return;}
    const lines=selected.map(o=>{
      const d=String(f.get('discount-'+o.id) || '').trim();
      return {offer:o.id,revision:o.revision,quantity:Number(f.get('quantity-'+o.id)),cents:o.cents ?? readCents(f.get('price-'+o.id)),
        discount:d?readCents(d):0};
    });
    if(lines.some(l=>l.cents===null || l.discount===null || l.discount>l.cents*l.quantity)){
      setMessage('Confira o preço e o desconto de cada item.');return;
    }
    setBusy(true);protocol.current ||= crypto.randomUUID();
    try{
      await request(base,profile,path,{method:'POST',body:{id:protocol.current,seller:selected[0].seller,reference:f.get('reference'),valid:f.get('valid'),lines}});
      setItems([]);form.reset();protocol.current='';setMessage('Proposta apresentada à empresa.');saved();
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <details><summary>Preparar proposta</summary><form onSubmit={submit} onChange={()=>{protocol.current='';}}>
    <label>Referência comercial <input name="reference" required maxLength={150}/></label>
    <label>Válida até <input name="valid" type="date" required/></label>
    <label>Adicionar oferta vigente <select defaultValue="" onChange={choose} disabled={busy || items.length>=50}>
      <option value="">Selecione</option>{offers.filter(o=>!items.includes(o.id) && (!selected.length || o.seller===selected[0].seller)).map(o=>
        <option key={o.id} value={o.id}>{o.sellerName} · {o.label}</option>)}</select></label>
    {selected.map(o=><fieldset key={o.id}><legend>{o.label}</legend>
      <label>Quantidade em {offerUnits[o.unit]?.toLowerCase()} <input name={'quantity-'+o.id} type="number" min="1" max="1000000" required/></label>
      {o.cents==null?<label>Preço unitário acordado em reais <input name={'price-'+o.id} inputMode="decimal" required maxLength={13}/></label>:
        <p>Preço unitário · {displayPrice(o.cents)}</p>}
      <label>Desconto total deste item em reais <input name={'discount-'+o.id} inputMode="decimal" maxLength={18}/></label>
      <button type="button" disabled={busy} onClick={()=>{setItems(prev=>prev.filter(id=>id!==o.id));protocol.current='';}}>Remover item</button>
    </fieldset>)}
    <button disabled={busy || !items.length}>Apresentar proposta</button>{message && <p role="status">{message}</p>}
  </form></details>;
}
