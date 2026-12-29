'use client';

import {useMemo,useRef,useState} from 'react';
import {TechnicalRequests} from './technical-access';
import {HelpAdmin,HelpPanel} from './help-panel';
import ModuleDesk,{CompanyModules,ModulePanels} from './module-menu';
import {EditionAdmin} from './journey-editions';
import MethodBrand from './method-brand';
import LibraryPanel from './library-panel';
import NoticePanel from './notice-panel';
import PortabilityPanel from './portability-panel';
import SellerCatalog from './seller-catalog';
import AssistedQuotes from './assisted-quotes';
import CycleRequests from './cycle-requests';
import CapacityPanel from './capacity-panel';
import {ContractNotice,SignedDownloads} from './contract-access';
import {individualAPI,individualJSON,useRecord} from './individual-request';

function partnerPeriod(term){
  return term.starts && term.ends?term.starts.split('-').reverse().join('/')+' a '+term.ends.split('-').reverse().join('/'):'Vigência não registrada';
}

function PartnerDesk({base,profile,version}){
  const [selected,setSelected]=useState('');
  const {data,message}=useRecord(base,'/auth/commercial/help-partners',version);
  if(!data)return <p role="status">{message || 'Consultando parceiras…'}</p>;
  const partner=data.find(p=>p.id===selected);
  const brand=partner?.brand;
  return <>
    <details><summary>Ficha da parceira</summary>
      {!data.length?<p>Nenhuma parceira cadastrada.</p>:<label>Consultoria parceira
        <select value={partner?.id || ''} onChange={e=>setSelected(e.target.value)}>
          <option value="">Selecione uma parceira</option>
          {data.map(p=><option key={p.id} value={p.id}>{p.name} · {p.document || p.id.slice(0,8)}</option>)}
        </select>
      </label>}
      {partner && <article key={partner.id} style={{overflowWrap:'anywhere'}}>
        <h4>{partner.name}</h4>
        {partner.document && <p>Documento · {partner.document}</p>}
        <p>Identificador da parceira · {partner.id}</p>
        <h5>Carteira e equipe</h5>
        <p>Empresas na carteira · {partner.portfolio.clients} no total, {partner.portfolio.private} com marca própria e {partner.portfolio.clients-partner.portfolio.private} com marca Rumo.</p>
        <p>Consultoria · {partner.team.assigned} de {partner.team.consultants} pessoas com perfil ativo têm atribuição em pelo menos uma empresa.</p>
        <h5>Contratos de capacidade da parceira</h5>
        {partner.contracts.length?<ul>{partner.contracts.map(c=><li key={c.reference}>{c.reference}{c.plan && ' · '+c.plan} · {partnerPeriod(c)}</li>)}</ul>:
          <p>Nenhum contrato de capacidade registrado para a parceira.</p>}
        <h5>Última condição registrada para a marca</h5>
        {brand?<p>{brand.reference} · revisão {brand.revision} · {partnerPeriod(brand)}. Exibição do Método FAROL na marca Rumo · {brand.showRumo?'sim':'não'}. Na marca própria · {brand.showPrivate?'sim':'não'}.</p>:
          <p>Nenhuma condição de marca registrada.</p>}
        <MethodBrand base={base} profile={profile} request={individualAPI} partner={partner.id}/>
        <HelpAdmin base={base} profile={profile} organizations={[partner]} request={individualAPI} partner={partner}/>
      </article>}
    </details>
    <HelpAdmin base={base} profile={profile} organizations={data} request={individualAPI}/>
  </>;
}

export default function IndividualCommercial({base,grants}){
  const [open,setOpen]=useState(false),[choice,setChoice]=useState('');
  const admin=grants.some(g=>g.role==='rumo_admin');
  const central=admin || grants.some(g=>['finance','commercial'].includes(g.role));
  const companies=grants.filter(g=>g.role==='client_admin');
  const company=companies.find(g=>g.organization===choice) || companies[0];
  if(!central && !company)return null;
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{central?'Operação comercial':'Situação contratual da empresa'}</summary>
    {open && <>{central && <CommercialDesk base={base} admin={admin}/>}
      {company && <>{companies.length>1 && <label>Empresa do contrato <select value={company.organization} onChange={e=>setChoice(e.target.value)}>
        {companies.map(o=><option value={o.organization} key={o.organization}>{o.name}</option>)}</select></label>}
        <ClientContract key={company.organization} base={base} org={company.organization} name={company.name}/></>}</>}
  </details>;
}

function CommercialDesk({base,admin}){
  const [version,setVersion]=useState(0),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const pending=useRef(null);
  const {data,message}=useRecord(base,'/auth/commercial/organizations',version);
  const profile=useMemo(()=>({individual:true,mode:admin?'rumo':'commercial'}),[admin]);
  async function register(e){
    e.preventDefault();const form=e.currentTarget,fields=new FormData(form);
    const name=fields.get('name').trim(),kind=fields.get('kind'),key=JSON.stringify([name,kind]);
    if(pending.current?.key!==key)pending.current={key,id:crypto.randomUUID()};
    setBusy(true);
    try{
      const result=await individualJSON(base,'/auth/commercial/organizations',{method:'POST',body:{id:pending.current.id,name,kind}});
      setNotice('Cadastro salvo. Identificador da organização · '+result.id);setVersion(v=>v+1);pending.current=null;form.reset();
    }catch(err){setNotice(err.message);}finally{setBusy(false);}
  }
  return <>{(message || notice) && <p role="status">{message || notice}</p>}
    {admin && <details><summary>Cadastrar organização</summary><form onSubmit={register}>
      <label>Nome da organização<input name="name" required maxLength={200}/></label>
      <label>Tipo<select name="kind"><option value="client">Cliente direta</option><option value="partner">Parceira</option></select></label>
      <button disabled={busy}>Salvar cadastro</button></form></details>}
    <SellerCatalog base={base} profile={profile} request={individualAPI}/><CycleRequests base={base} profile={profile} request={individualAPI}/>
    {admin && <EditionAdmin base={base} profile={profile} request={individualAPI}/>}
    {admin && <MethodBrand base={base} profile={profile} request={individualAPI}/>}
    {admin && data && <TechnicalRequests base={base} companies={data}/>}
    {admin && <PartnerDesk base={base} profile={profile} version={version}/>}
    {admin && data && <ModuleDesk base={base} profile={profile} organizations={data} request={individualAPI}/>}
    {data && <CapacityPanel base={base} profile={profile} organizations={data} request={individualAPI}/>}
  </>;
}

function ClientContract({base,org,name}){
  const {data,message}=useRecord(base,'/auth/organizations/'+org+'/contract-access');
  const profile=useMemo(()=>({individual:true,mode:'client'}),[]);
  return <>{message && <p role="status">{message}</p>}{data && <><p>{name}</p><ContractNotice view={data}/>
    {['active','warning','export','read_only'].includes(data.access) && <><CompanyModules base={base} org={org} profile={profile} request={individualAPI}>
        <ModulePanels panels={{
          v8library:label=><LibraryPanel base={base} org={org} profile={profile} label={label} request={individualAPI} canWrite={['active','warning'].includes(data.access)}/>,
          v7help:label=><HelpPanel base={base} org={org} profile={profile} label={label} request={individualAPI}/>,
          notif:label=><NoticePanel base={base} org={org} label={label} request={individualAPI} manage/>
        }}/>
      </CompanyModules><PortabilityPanel key={org} base={base} profile={profile} request={individualAPI} org={org} canRestore={['active','warning'].includes(data.access)}/><AssistedQuotes base={base} profile={profile} org={org} request={individualAPI}/><CapacityPanel base={base} organizations={[{id:org,kind:'client',name}]} profile={profile} request={individualAPI}/></>}
    {data.access==='signed_only' && <SignedDownloads base={base} org={org} profile={profile} request={individualAPI}/>}</>}</>;
}
