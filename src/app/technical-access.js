'use client';

import {useEffect,useState} from 'react';
import {individualJSON,useRecord} from './individual-request';

const areas={plano:'Plano de ação',evidencias:'Evidências e atas',fiscal:'Documentos NR-1'};
const scopeDetails={
  plano:'Medidas, setores, responsáveis, situação e prazos das execuções.',
  evidencias:'Nomes das evidências e atas da Jornada, datas e atividades vinculadas.',
  fiscal:'Títulos, versões e datas dos documentos disponíveis à empresa.',
};
const states={pending:'Aguardando decisão',approved:'Autorizado',rejected:'Recusado',expired:'Vencido',revoked:'Revogado'};
const progress={planned:'Planejada',underway:'Em andamento',completed:'Concluída',suspended:'Suspensa',cancelled:'Cancelada'};
const date=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Fortaleza'});

export function TechnicalRequests({base,companies}){
  const [org,setOrg]=useState('');
  const company=companies.find(c=>c.id===org);
  return <details><summary>Solicitar acesso técnico</summary>
    <p>Informe à cliente o motivo da consulta. A empresa decide qual ciclo liberar e por quanto tempo.</p>
    <label>Cliente direta<select value={company?.id || ''} onChange={e=>setOrg(e.target.value)}>
      <option value="">Escolha uma empresa</option>
      {companies.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}
    </select></label>
    {company && <Requests key={company.id} base={base} org={org}/>}
  </details>;
}

export function ClientAuthorizations({base,org}){
  const [open,setOpen]=useState(false);
  return <details data-area="autorizacoes" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.target.open);}}>
    <summary>Autorizações à Rumo</summary>
    <p>Confira quem pediu acesso, a finalidade e a área. Você pode autorizar a consulta por até 30 dias, recusar ou revogar a qualquer momento.</p>
    {open && <Requests key={org} base={base} org={org}/>}
  </details>;
}

function Requests({base,org}){
  const path='/auth/organizations/'+org+'/technical-access';
  const [version,refresh]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [area,setArea]=useState('plano');
  const {data,message}=useRecord(base,path,version);
  async function send(body){
    setBusy(true);setNotice('');
    try{
      await individualJSON(base,path,{method:'POST',body});
      setNotice(({request:'Pedido enviado à empresa.',approve:'Acesso autorizado.',reject:'Solicitação recusada.',revoke:'Acesso revogado.'})[body.operation]);
      return true;
    }catch(e){setNotice(e.message);return false;}
    finally{setBusy(false);refresh(v=>v+1);}
  }
  if(!data)return <p role="status">{message || 'Consultando solicitações…'}</p>;
  return <>
    <p>Somente leitura. Esta autorização não permite alterar dados, baixar arquivos ou consultar respostas individuais. Os horários seguem o fuso de Fortaleza.</p>
    {!data.client && <form onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget;
      if(await send({operation:'request',scope:area,reason:new FormData(form).get('reason'),id:crypto.randomUUID()}))form.reset();
    }}>
      <label>Área<select value={area} onChange={e=>setArea(e.target.value)}>
        {Object.entries(areas).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
      <p>{scopeDetails[area]}</p>
      <label>Motivo da consulta<textarea required name="reason" maxLength={500}/></label>
      <button disabled={busy}>Enviar pedido de acesso</button>
    </form>}
    <p role="status">{notice}</p>
    {data.requests.length===0 && <p>Não há solicitações registradas.</p>}
    {data.requests.map(r=><article key={r.id}><h3>{areas[r.area]} · {states[r.state]}</h3>
      <p>{r.person} · {date(r.requested)}</p>
      <p>{r.reason}</p><p>{scopeDetails[r.area]}</p>
      {r.cycle && <p>Ciclo · {r.cycle}</p>}
      {r.at && <p>Decisão em {date(r.at)}{r.until && ' · Validade até '+date(r.until)}</p>}
      {r.revoked && <p>Revogação em {date(r.revoked)}</p>}
      {data.client && !r.mine && r.state==='pending' && <>
        {data.cycles.length===0?<p>Prepare um ciclo oficial para poder autorizar a consulta.</p>:<form onSubmit={e=>{
          e.preventDefault();const f=new FormData(e.currentTarget);
          if(window.confirm('Permitir a consulta de '+areas[r.area]+' por '+r.person+' durante '+f.get('days')+' dia(s)?'))
            send({operation:'approve',id:r.id,cycle:f.get('cycle'),days:Number(f.get('days'))});
        }}>
          <label>Ciclo autorizado<select name="cycle" defaultValue="" required><option disabled value="">Escolha o ciclo</option>
            {data.cycles.map(c=><option key={c.id} value={c.id}>{c.name} · {c.id.slice(-8)}</option>)}
          </select></label>
          <label>Validade em dias<input type="number" name="days" min="1" max="30" defaultValue="30" required/></label>
          <button disabled={busy}>Autorizar consulta</button>
        </form>}
        <button disabled={busy} className="secondary" onClick={()=>{if(window.confirm('Recusar o pedido de '+r.person+'?'))send({operation:'reject',id:r.id});}}>Recusar pedido</button>
      </>}
      {data.client && r.state==='approved' && <button disabled={busy} onClick={()=>{
        if(window.confirm('Revogar agora a consulta de '+areas[r.area]+' por '+r.person+'?'))send({operation:'revoke',id:r.id});
      }}>Revogar autorização</button>}
      {r.mine && r.state==='approved' && <AuthorizedView base={base} path={path+'/'+r.id} until={r.until}/>}
    </article>)}
  </>;
}

function AuthorizedView({base,path,until}){
  const [open,setOpen]=useState(false),[rows,setRows]=useState(null),[message,setMessage]=useState('');
  useEffect(()=>{
    if(!open)return;
    const c=new AbortController();
    individualJSON(base,path,{signal:c.signal}).then(data=>{if(!c.signal.aborted)setRows(data);})
      .catch(e=>{if(!c.signal.aborted)setMessage(e.message);});
    const timer=setInterval(()=>{if(Date.now()>=Date.parse(until))setOpen(false);},1000);
    return ()=>{clearInterval(timer);c.abort();};
  },[base,path,open,until]);
  return <><button type="button" className="secondary" onClick={()=>{setMessage('');setRows(null);setOpen(!open);}}>
    {open?'Fechar consulta':'Abrir consulta autorizada'}</button>
    {open && <section><p role="status">{message || (rows?.length===0?'Nenhum registro disponível.':'')}</p>
      {rows?.map((row,i)=><article key={i}><strong>{row.title}</strong>
        {row.scope && <p>{row.scope} · {progress[row.status]} · {row.responsible.join(', ')}</p>}
        {row.activities && <p>Atividades · {row.activities.join(', ')}</p>}
        <p>{row.version && 'Versão '+row.version+' · '}{row.date?.length===10?'Prazo · '+row.date.split('-').reverse().join('/'):date(row.date)}</p>
      </article>)}
    </section>}
  </>;
}
