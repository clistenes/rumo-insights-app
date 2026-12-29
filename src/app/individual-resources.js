'use client';

import {useState} from 'react';
import {CompanyModules,ModulePanels} from './module-menu';
import {HelpPanel} from './help-panel';
import LibraryPanel from './library-panel';
import {individualAPI} from './individual-request';

const reader={individual:true,mode:'reader'};
const roles=['client_monitor','journey_member','plan_member','cycle_reviewer','effect_reviewer'];

export function CompanyResources({base,org}){
  return <CompanyModules base={base} org={org} profile={reader} request={individualAPI}>
    <ModulePanels panels={{
      v7help:label=><HelpPanel base={base} profile={reader} org={org} label={label} request={individualAPI}/>,
      v8library:label=><LibraryPanel base={base} profile={reader} org={org} label={label} request={individualAPI}/>
    }}/>
  </CompanyModules>;
}

export default function IndividualResources({base,grants}){
  const [open,setOpen]=useState(false),[choice,setChoice]=useState('');
  const companies=grants.filter((g,i)=>roles.includes(g.role) && !grants.some(other=>other.organization===g.organization && other.role==='client_admin')
    && grants.findIndex(other=>other.organization===g.organization && roles.includes(other.role))===i);
  const selected=companies.find(g=>g.organization===choice) || companies[0];
  if(!selected)return null;
  return <details data-area="v7help" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Materiais de apoio</summary>
    {open && <>{companies.length>1 && <label>Empresa dos materiais <select value={selected.organization} onChange={e=>setChoice(e.target.value)}>
      {companies.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>}
      <CompanyResources key={selected.organization} base={base} org={selected.organization}/></>}
  </details>;
}
