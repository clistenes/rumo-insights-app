'use client';

import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

const labels={acessos:'contatos e acessos',empresa:'cadastro da empresa',evidencias:'evidências e atas',
  plano:'Plano de ação',fiscal:'documentos do ciclo',ciclo:'gerenciamento da coleta'};

export default function JourneyShortcut({task}){
  const anchor=useRef(null);
  const [target,setTarget]=useState(null);
  const [visiting,setVisiting]=useState(false);
  const name=labels[task.area];
  useEffect(()=>{
    const panel=anchor.current?.closest('[data-area="v8dashboard"]');
    if(!name || !panel)return;
    // Stay in the current dashboard. The surrounding workspace can list a
    // different organization or cycle in its independent selectors.
    const find=()=>setTarget(panel.querySelector('details[data-area="'+task.area+'"]'));
    find();
    const observer=new MutationObserver(find);
    observer.observe(panel,{childList:true,subtree:true});
    return ()=>observer.disconnect();
  },[name,task.area]);
  function jump(){
    setVisiting(true);
    target.open=true;
    target.querySelector('summary')?.focus();
    target.scrollIntoView({block:'start'});
  }
  return <div ref={anchor}>
    {target && <button type="button" onClick={jump}>Abrir {name}</button>}
    {visiting && target && createPortal(<button type="button" className="secondary" onClick={()=>{
      setVisiting(false);
      anchor.current.querySelector('button')?.focus();
      anchor.current.scrollIntoView({block:'center'});
    }}>Voltar à atividade da Jornada · {task.name}</button>,target)}
  </div>;
}
