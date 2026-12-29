'use client';

import {useEffect,useState} from 'react';
import {request as demoRequest} from './demo-request';

export default function MethodBrand({base,profile,request=demoRequest,partner}){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{partner?'Configurar identidade da parceira':'Identidade do Método FAROL por contrato'}</summary>{open && <Terms request={request} base={base} profile={profile} partner={partner}/>}
  </details>;
}
function Terms({base,profile,request,partner}){
  const [parties,setParties]=useState([]),[selected,setSelected]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
  const path='/commercial/method-brand';
  useEffect(()=>{
    const c=new AbortController();request(base,profile,path,{signal:c.signal}).then(v=>{if(!c.signal.aborted)setParties(v);})
      .catch(e=>{if(!c.signal.aborted){setParties([]);setMessage(e.message);}});
    return ()=>c.abort();
  },[base,profile,version,request]);
  const party=parties.find(p=>p.id===(partner || selected)),term=party?.history[0];
  async function save(e){
    e.preventDefault();setBusy(true);const f=new FormData(e.currentTarget);
    try{
      await request(base,profile,path+'/'+party.id,{method:'POST',body:{revision:term?.revision || 0,reference:f.get('reference'),
        starts:f.get('starts'),ends:f.get('ends'),showRumo:f.has('rumo'),showPrivate:f.has('private')}});
      setMessage('Condição contratual registrada.');setVersion(v=>v+1);
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <>{!partner && <label>Parte contratante <select value={selected} onChange={e=>{setSelected(e.target.value);setMessage('');}}>
    <option value="">Selecione</option>{parties.map(p=><option key={p.id} value={p.id}>{p.name} · {p.kind==='partner'?'Parceira':'Cliente direta'}</option>)}</select></label>}
    {party && <><form key={party.id+':'+(term?.revision || 0)} onSubmit={save}>
      <label>Referência contratual <input name="reference" defaultValue={term?.reference} maxLength={150} required/></label>
      <label>Início da vigência <input type="date" name="starts" defaultValue={term?.starts} required/></label>
      <label>Fim da vigência <input type="date" name="ends" defaultValue={term?.ends} required/></label>
      <label><input type="checkbox" name="rumo" defaultChecked={term?.showRumo}/> Exibir Método FAROL na marca Rumo</label>
      {party.kind==='partner' && <label><input type="checkbox" name="private" defaultChecked={term?.showPrivate}/> Exibir Método FAROL na marca própria da parceira</label>}
      <button disabled={busy}>Salvar condição contratual</button>
    </form>
    {!!party.history.length && <details><summary>Histórico da identidade contratada</summary><ol>{party.history.map(t=><li key={t.revision}>
      {t.reference} · versão {t.revision} · {t.starts} a {t.ends} · marca Rumo {t.showRumo?'com FAROL':'sem FAROL'}
      {party.kind==='partner' && ' · marca própria '+(t.showPrivate?'com FAROL':'sem FAROL')}</li>)}</ol></details>}</>}
    {message && <p role="status">{message}</p>}</>;
}
