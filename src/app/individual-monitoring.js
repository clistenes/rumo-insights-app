'use client';

import {useState} from 'react';
import {CompanyModules,ModulePanels} from './module-menu';
import MonitoringPanel from './monitoring-panel';
import ComparisonPanel from './comparison-panel';
import {individualAPI} from './individual-request';

export default function IndividualMonitoring({base,grants}){
  const rights=grants.filter(g=>g.role==='client_admin' || g.role==='effect_reviewer');
  const companies=rights.filter((g,i)=>rights.findIndex(other=>other.organization===g.organization)===i);
  const [choice,setChoice]=useState(''),[open,setOpen]=useState(false);
  const company=companies.find(g=>g.organization===choice) || companies[0];
  if(!company)return null;
  return <details data-area="v7monitor" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Gestão contínua</summary>
    {open && <>{companies.length>1?<label>Empresa do acompanhamento <select value={company.organization} onChange={e=>setChoice(e.target.value)}>
      {companies.map(c=><option key={c.organization} value={c.organization}>{c.name}</option>)}</select></label>:<p>{company.name}</p>}
      <CompanyModules key={company.organization} base={base} org={company.organization} request={individualAPI}>
        <ModulePanels panels={{
          v7monitor:label=><MonitoringPanel base={base} org={company.organization} label={label} request={individualAPI}/>,
          v8comparar:label=><ComparisonPanel base={base} org={company.organization} label={label} request={individualAPI}/>
        }}/>
      </CompanyModules>
    </>}
  </details>;
}
