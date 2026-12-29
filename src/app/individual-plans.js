'use client';

import CyclePicker from './cycle-picker';
import {useCallback,useState} from 'react';
import {useRecord,individualJSON} from './individual-request';
import PlanProject from './plan-project';
import PreventiveMeasures from './preventive-measures';
import PlanOpinions from './plan-opinions';

export function IndividualProject({base,path,sourcePath,editable,onChange,target}){
  const access=useCallback((route,options)=>individualJSON(base,route==='/preliminary'?sourcePath:path+route,options),[base,path,sourcePath]);
  return <PlanProject target={target} access={access} editable={editable} onChange={onChange}
    decisions={refresh=><PreventiveMeasures access={access} showPreliminary={Boolean(sourcePath)} editable={editable} poll refresh={refresh}
      opinions={(preliminary,changed)=><PlanOpinions base={base} path={path+'/opinions'} editable={editable} preliminary={preliminary} refresh={changed}/>}/>}/>;
}
export default function IndividualPlans({base,grants}){
  const companies=grants.filter(g=>g.role==='plan_member' && !grants.some(a=>a.role==='client_admin' && a.organization===g.organization));
  const [choice,setChoice]=useState(''),[open,setOpen]=useState(false);
  const org=companies.find(g=>g.organization===choice) || companies[0];
  if(!org)return null;
  return <details data-area="plano" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}><summary>Planos de ação da equipe</summary>
    {open && <>{companies.length>1?<label>Empresa do projeto <select value={org.organization} onChange={e=>setChoice(e.target.value)}>
      {companies.map(g=><option key={g.organization} value={g.organization}>{g.name}</option>)}</select></label>:<p>{org.name}</p>}
      <Projects key={org.organization} base={base} path={'/auth/organizations/'+org.organization+'/plans'}/></>}</details>;
}
function Projects({base,path}){
  const [choice,setChoice]=useState(''),[version,setVersion]=useState(0);
  const {data,message}=useRecord(base,path,version);
  const cycle=data?.find(c=>c.id===choice) || data?.[0];
  return <>{message && <p role="status">{message}</p>}
    {data?.length===0 && <p>Nenhum projeto atribuído a esta conta.</p>}
    {cycle && <><CyclePicker cycles={data} label="Ciclo do plano" value={cycle?.id} onSelect={setChoice}/>
      <IndividualProject key={cycle.id} base={base} path={path+'/'+cycle.id} editable={cycle.canWrite} onChange={()=>setVersion(v=>v+1)}/></>}</>;
}
