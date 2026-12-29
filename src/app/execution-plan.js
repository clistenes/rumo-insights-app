'use client';

import {compactLimit} from './cycle-options.mjs';
import CyclePicker from './cycle-picker';
import {useCallback,useEffect,useState} from 'react';
import MeasureDecisions from './measure-decisions';
import PlanProject,{PlanCounts} from './plan-project';
import {request} from './demo-request';
export {PlanCounts};

export default function ExecutionPlan({base,profile,path,onChange}){
  const access=useCallback((route,options)=>request(base,profile,path+'/plan'+route,options),[base,profile,path]);
  return <PlanProject access={access} onChange={onChange} exportRoute="/export"
    decisions={refresh=><MeasureDecisions base={base} profile={profile} path={path} refresh={refresh}/>}/>;
}

export function MemberPlans({ base, profile, org }) {
  const [cycles, setCycles] = useState([]);
  const [choice,setChoice] = useState('');
  const [open, setOpen] = useState('');
  const [message,setMessage] = useState('');
  const refresh = useCallback(async (signal) => {
    try {
      const result = await request(base,profile,'/organizations/' + org + '/plans',{ signal });
      if (!signal?.aborted) { setCycles(result); setMessage(''); }
    } catch (err) { if (!signal?.aborted) {setMessage(err.message);setCycles([]);} }
  },[base,profile,org]);
  useEffect(() => { const c = new AbortController(); refresh(c.signal); const timer=setInterval(() => refresh(c.signal),15000);
    return () => { c.abort(); clearInterval(timer); }; },[refresh]);
  const selected = cycles.find(c=>c.id===choice) || cycles[0];
  return <section><h3>Planos de ação</h3>{message && <p role="status">{message}</p>}
    {cycles.length>compactLimit && <CyclePicker cycles={cycles} label="Ciclo do plano" value={selected.id} onSelect={id=>{setOpen('');setChoice(id);}}/>}
    {(cycles.length>compactLimit ? [selected] : cycles).map((c) => <article key={c.id}><h4>{c.name}</h4><PlanCounts counts={c.plan} />
      <button type="button" onClick={() => setOpen(open === c.id ? '' : c.id)}>{open === c.id ? 'Fechar Plano' : 'Abrir Plano'}</button>
      {open === c.id && <ExecutionPlan base={base} profile={profile} path={'/organizations/'+org+'/cycles/'+c.id} onChange={refresh} />}
    </article>)}</section>;
}
