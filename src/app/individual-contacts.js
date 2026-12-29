'use client';

import {useRef,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';

export default function IndividualContacts({base,org}){
  const [open,setOpen]=useState(false);
  return <details data-area="acessos" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Contatos da empresa</summary>
    {open && <Contacts key={org} base={base} path={'/auth/organizations/'+org+'/people'}/>}
  </details>;
}
function Contacts({base,path}){
  const pending=useRef(null);
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const {data,message}=useRecord(base,path,version);
  async function save(e){
    e.preventDefault();const form=e.currentTarget,fields=new FormData(form);
    const name=fields.get('name').trim(),email=fields.get('email').trim(),key=JSON.stringify([name,email]);
    if(pending.current?.key!==key)pending.current={key,id:crypto.randomUUID()};
    setBusy(true);
    try{
      await individualJSON(base,path,{method:'POST',body:{id:pending.current.id,name,email}});
      pending.current=null;form.reset();setVersion(v=>v+1);setNotice('Contato cadastrado.');
    }catch(err){setNotice(err.message);}finally{setBusy(false);}
  }
  return <>{(message || notice) && <p role="status">{message || notice}</p>}
    {data && <>{data.length?<ul>{data.map(p=><li key={p.id}>{p.name}{p.email && ' · '+p.email} · {p.account?'Com conta':'Sem conta'}</li>)}</ul>:<p>Nenhum contato cadastrado.</p>}
      <form onSubmit={save}><label>Nome do contato<input name="name" required maxLength={200}/></label>
        <label>E-mail para contato (opcional)<input name="email" type="email" maxLength={254}/></label>
        <button disabled={busy}>Cadastrar contato</button></form></>}</>;
}
