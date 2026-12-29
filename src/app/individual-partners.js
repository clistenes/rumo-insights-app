'use client';

import {useState} from 'react';
import {CompanyResources} from './individual-resources';
import SellerCatalog from './seller-catalog';
import CycleRequests from './cycle-requests';
import TransferPanel from './transfer-panel';
import PartnerPanel from './partner-panel';
import {AssessmentCycles} from './individual-assessments';
import {individualAPI,useRecord} from './individual-request';

const accessNames={directory:'Cadastro',read:'Leitura técnica',edit:'Edição técnica'};


export default function IndividualPartners({base,profile}){
  const [open,setOpen]=useState(false);
  const admin=profile.grants.some(g=>g.role==='partner_admin');
  const central=profile.grants.some(g=>g.role==='rumo_admin');
  if(central && !admin && !profile.grants.some(g=>g.role==='partner_consultant'))return <TransferPanel base={base} profile={profile} request={individualAPI}/>;
  if(!admin && !profile.grants.some(g=>g.role==='partner_consultant'))return null;
  return <details data-area="home" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Carteira da parceira</summary>
    {open && <>{admin && <><SellerCatalog base={base} profile={profile} request={individualAPI}/><PartnerPanel base={base} profile={profile} request={individualAPI}/></>}
      {(admin || central) && <TransferPanel base={base} profile={profile} request={individualAPI}/>}<PartnerClients base={base} admin={admin}/></>}
  </details>;
}

function PartnerClients({base,admin}){
  const {data,message}=useRecord(base,'/auth/partner/clients');
  const [choice,setChoice]=useState('');
  const company=data?.find(g=>g.organization===choice) || data?.[0];
  return <>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhuma cliente atribuída à conta.</p>}
    {company && <><label>Cliente atribuída <select value={company.organization} onChange={e=>setChoice(e.target.value)}>
      {data.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>
      <p>{accessNames[company.mode]}</p><CompanyResources key={company.organization} base={base} org={company.organization}/>
      {!admin && company.mode==='edit' && <CycleRequests base={base} org={company.organization} request={individualAPI}/>}
      {company.mode!=='directory' && <AssessmentCycles key={company.organization+company.mode} base={base} org={company.organization} partner partnerEdit={company.mode==='edit'}/>}</>}
  </>;
}
