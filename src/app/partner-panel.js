'use client';

import {CompanyPicker} from './cycle-picker';
import {compactLimit} from './cycle-options.mjs';
import AssistedQuotes from './assisted-quotes';

import { useEffect,useRef,useState } from 'react';
import CycleRequests from './cycle-requests';
import ReportLogo from './report-logo';
import {ChannelDesk} from './external-channel';
import { request as demoRequest } from './demo-request';

const modes={revoked:'Sem acesso',directory:'Cadastro',read:'Leitura técnica',edit:'Edição técnica'};

export default function PartnerPanel({base,profile,onChange,request=demoRequest}){
  const [portfolios,setPortfolios]=useState([]);
  const [selected,setSelected]=useState({});
  const [version,setVersion]=useState(0);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const pending=useRef(null);
  useEffect(()=>{
    const c=new AbortController();
    let sequence=0;
    async function load(){
      const current=++sequence;
      try{
        const rows=await request(base,profile,'/partner/portfolio',{signal:c.signal});
        if(!c.signal.aborted && current===sequence)setPortfolios(rows);
      }catch(e){if(!c.signal.aborted && current===sequence){setPortfolios([]);setMessage(e.message);}}
    }
    load();const timer=setInterval(load,15000);window.addEventListener('focus',load);
    return ()=>{c.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[base,profile,version,request]);
  async function save(e,path,body){
    e.preventDefault();setBusy(true);setMessage('');
    if(path==='/partner/portfolio'){
      const key=JSON.stringify(body);
      if(pending.current?.key!==key) pending.current={key,id:crypto.randomUUID()};
      body={...body,id:pending.current.id};
    }
    try{
      const result=await request(base,profile,path,{method:'POST',body});
      if(result?.id && body.partner)setSelected(old=>({...old,[body.partner]:result.id}));
      pending.current=null;setVersion(n=>n+1);await onChange?.();setMessage('Carteira atualizada.');
    }
    catch(err){setMessage(err.message);}finally{setBusy(false);}
  }
  return <section data-area="empresa" data-label="Gestão da carteira parceira"><h3>Gestão da carteira parceira</h3><p role="status">{message}</p>
    {portfolios.map(p=>{
      const large=p.clients.length>compactLimit;
      const client=p.clients.find(c=>c.id===selected[p.id]) || p.clients[0];
      return <section key={p.id}><h4>{p.name} · {p.clients.length} cliente(s)</h4><p>Identificador para pedidos de transferência · {p.id}</p>
      <ReportLogo request={request} base={base} profile={profile} org={p.id}/>
      <details><summary>Cadastrar cliente da parceira</summary><form onSubmit={e=>{
        const f=new FormData(e.currentTarget);
        save(e,'/partner/portfolio',{partner:p.id,name:f.get('name'),document:f.get('document'),whiteLabel:f.get('brand')==='private'});
      }}>
        <label>Nome da cliente <input name="name" maxLength={200} required/></label>
        <label>CNPJ <input name="document" maxLength={32}/></label>
        <label>Marca contratada <select name="brand" required defaultValue=""><option value="">Selecione</option>
          <option value="private">Marca própria da parceira</option><option value="rumo">Marca Rumo</option></select></label>
        <button disabled={busy}>Cadastrar na carteira</button>
      </form></details>
      {large && <CompanyPicker label="Cliente da parceira" companies={p.clients} disabled={busy} value={client.id}
        onSelect={id=>setSelected(old=>({...old,[p.id]:id}))}/>}
      {(large ? [client] : p.clients).map(c=><details key={c.assignment} data-client={c.id}><summary>{c.name} · {c.whiteLabel?'Marca própria':'Marca Rumo'}</summary>
        <AssistedQuotes base={base} request={request} profile={profile} org={c.id}/>
        <CycleRequests request={request} base={base} profile={profile} org={c.id}/>
        <ChannelDesk request={request} key={c.id} base={base} profile={profile} org={c.id}/>
        <form key={c.brandRevision} onSubmit={e=>{
          const f=new FormData(e.currentTarget);save(e,'/partner/portfolio/'+c.assignment,
            {whiteLabel:!c.whiteLabel,revision:c.brandRevision,reason:f.get('reason')});
        }}>
          <label>Justificativa da alteração de marca <input name="reason" required maxLength={1000}/></label>
          <button disabled={busy}>Alterar para {c.whiteLabel?'marca Rumo':'marca própria'}</button>
        </form>
        {p.consultants.map(person=>{
          const seat=c.seats.find(s=>s.account===person.id);
          return <form key={person.id+':'+(seat?.revision||0)} onSubmit={e=>{
            const f=new FormData(e.currentTarget);save(e,'/partner/portfolio/'+c.assignment,
              {account:person.id,mode:f.get('mode'),revision:seat?.revision||0,reason:f.get('reason')});
          }}>
            <label>{person.name} · {modes[seat?.mode||'revoked']} · atribuir acesso <select name="mode" defaultValue={seat?.mode||'read'}>
              {Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            <label>Justificativa da atribuição <input name="reason" required maxLength={1000}/></label>
            <button disabled={busy}>Salvar acesso individual</button>
          </form>;
        })}
      </details>)}
    </section>;})}
  </section>;
}
