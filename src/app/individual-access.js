'use client';

import WorkspaceShell, {Entry} from './workspace-shell';
import {allowJourneyNavigation} from './journey-activity-form';
import MethodRegistry from './method-registry';
import DirectoryPanel from './directory-panel';
import LibraryPanel from './library-panel';
import AuditPanel from './audit-panel';
import NoticePanel from './notice-panel';
import {individualAPI,individualJSON} from './individual-request';
import IndividualResources from './individual-resources';
import IndividualMonitoring from './individual-monitoring';
import IndividualPlans from './individual-plans';
import IndividualParticipation from './individual-participation';
import IndividualCommercial from './individual-commercial';
import IndividualPartners from './individual-partners';
import IndividualAssessments from './individual-assessments';
import IndividualWorkspace from './individual-workspace';
import {useCallback,useEffect,useRef,useState} from 'react';

const journeyDestinationKey='rumo-activity-destination';
const journeyDestination=/^#empresa\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/jornada\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/([^/?#]{1,384})$/i;
const curatorProfile={individual:true,mode:'curator'};
const roleNames={rumo_admin:'Administração Rumo',partner_admin:'Gestão da parceira',partner_consultant:'Consultoria',
  client_admin:'Administração da cliente',client_monitor:'Acompanhamento da coleta',cycle_reviewer:'Revisão técnica',effect_reviewer:'Revisão de eficácia',
  journey_member:'Equipe da Jornada',plan_member:'Equipe do plano',commercial:'Comercial',finance:'Financeiro',library_curator:'Curadoria',
  method_admin:'Administração metodológica',method_reviewer:'Revisão metodológica',support_directory:'Suporte',method_directory:'Consulta metodológica'};

function IndividualDirectory({base,grants}){
  const [open,setOpen]=useState(false);
  if(!grants.some(g=>['rumo_admin','commercial','finance','support_directory','method_directory','partner_admin','partner_consultant','client_admin','cycle_reviewer','client_monitor'].includes(g.role)))return null;
  return <details onToggle={e=>{if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}>
    <summary>Consultar empresas</summary>{open && <DirectoryPanel base={base} request={individualAPI}/>}</details>;
}

export default function IndividualAccess({base}){
  const [profile,setProfile]=useState(null),[ready,setReady]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const query=useRef(null);
  const [configured,setConfigured]=useState(false);
  const [invitation,setInvitation]=useState('');
  const [target,setTarget]=useState(null);
  const [matrix,setMatrix]=useState(null);
  useEffect(()=>{
    function readDestination(){
      let fragment=window.location.hash;
      try {
        if(fragment && journeyDestination.test(fragment)){
          sessionStorage.setItem(journeyDestinationKey,JSON.stringify({fragment,at:Date.now()}));
        } else if(!fragment){
          const saved=JSON.parse(sessionStorage.getItem(journeyDestinationKey));
          if(saved && Date.now()-saved.at<15*60*1000)fragment=saved.fragment;
        }
      } catch { /* A navigation in the active page also works without storage. */ }
      const route=journeyDestination.exec(fragment);
      if(route){
        try {setTarget({org:route[1],cycle:route[2],activity:decodeURIComponent(route[3])});} catch {setTarget(null);}
      } else setTarget(null);
    }
    readDestination();window.addEventListener('hashchange',readDestination);
    return ()=>window.removeEventListener('hashchange',readDestination);
  },[]);
  useEffect(()=>{
    if(profile && target){
      try {sessionStorage.removeItem(journeyDestinationKey);}catch{}
      if(journeyDestination.test(window.location.hash))window.history.replaceState(null,'',window.location.pathname+window.location.search);
    }
  },[profile,target]);
  useEffect(()=>{
    function read(){const id=new URLSearchParams(window.location.hash.slice(1)).get('convite') || '';
      setInvitation(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)?id:'');}
    read();window.addEventListener('hashchange',read);return ()=>window.removeEventListener('hashchange',read);
  },[]);
  const load=useCallback(async(signal)=>{
    try{
      const r=await fetch(new URL('/auth/session',base),{credentials:'include',cache:'no-store',signal});
      if(signal.aborted)return;
      setConfigured(r.ok || r.status===401);
      if(r.status===404)throw new Error('O login individual ainda não está configurado na API. Consulte a administração.');
      if(r.status===401){if(!signal.aborted){setProfile(null);setMessage('');}return;}
      if(!r.ok)throw new Error('Falha ao consultar o acesso individual.');
      const user=await r.json();if(!signal.aborted){setProfile(user);setMessage('');}
    }catch(e){if(!signal.aborted){setProfile(null);setMessage(e.message);}}
    finally{if(!signal.aborted)setReady(true);}
  },[base]);
  useEffect(()=>{
    function refresh(){query.current?.abort();query.current=new AbortController();load(query.current.signal);}
    const timer=setInterval(refresh,60000);refresh();window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);
    return ()=>{clearInterval(timer);query.current?.abort();window.removeEventListener('focus',refresh);window.removeEventListener('pageshow',refresh);};
  },[load]);
  const methods=useCallback((route,options)=>individualJSON(base,'/auth/methods'+route,options),[base]);
  const account=profile?.account;
  useEffect(()=>{setMatrix(null);},[account]);
  function openMatrix(org,cycle){
    setMatrix(previous=>({account,org,cycle,visit:(previous?.visit || 0)+1}));
  }
  const destination=matrix?.account===account?matrix:null;
  useEffect(()=>{
    if(!account)return;
    let last=0;const c=new AbortController();
    async function active(event){
      const now=Date.now();if(!event.isTrusted || document.hidden || now-last<60000)return;
      last=now;
      try{
        const response=await fetch(new URL('/auth/activity',base),{method:'POST',credentials:'include',signal:c.signal});
        if(!c.signal.aborted && response.status===401){setProfile(null);setMessage('Sua sessão expirou. Entre novamente.');}
      }catch{ /* A consulta periódica de sessão mostra a falha de conexão. */ }
    }
    const events=['pointerdown','keydown','wheel'];
    events.forEach(type=>window.addEventListener(type,active,{passive:true}));
    return ()=>{c.abort();events.forEach(type=>window.removeEventListener(type,active));};
  },[base,account]);
  async function logout(all){
    if(!allowJourneyNavigation())return;
    query.current?.abort();setBusy(true);
    try{
      const r=await fetch(new URL(all?'/auth/logout-all':'/auth/logout',base),{method:'POST',credentials:'include'});
      if(!r.ok)throw new Error('Falha ao encerrar a sessão. Tente novamente.');
      setProfile(null);setTarget(null);setMessage(all?'Sessões da plataforma encerradas em todos os dispositivos.':'Sessão da plataforma encerrada.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  const login = ready && configured && (!profile || invitation) && <form action={new URL('/auth/login',base).href} method="post">
    {invitation && <><input type="hidden" name="invitation" value={invitation}/><p>Para aceitar, entre com o e-mail que recebeu o convite.</p></>}
    <button>{invitation?'Aceitar convite e entrar':'Entrar com minha conta'}</button>
  </form>;
  if (!profile) return <Entry>
    <h1>Acesso da empresa</h1>
    {(!ready || configured) && <p>{ready ? 'Entre com o acesso cadastrado pela empresa. O menu apresenta as áreas disponíveis ao seu perfil.' : 'Consultando sessão…'}</p>}
    {login}
    {message && <p role="status">{message}</p>}
  </Entry>;
  const client = profile.grants.some(g=>g.role==='client_admin');
  return <WorkspaceShell key={account} title={client?'Painel executivo':'Minha área'} name={profile.name}
    description={client?'Confira a situação do ciclo, as prioridades e a próxima atividade.':null}
    actions={<><button disabled={busy} onClick={()=>logout(false)}>Sair deste dispositivo</button>
      <button disabled={busy} onClick={()=>logout(true)}>Sair de todos os dispositivos</button></>}>
    {login}{message && <p role="status">{message}</p>}
    <IndividualWorkspace key={[profile.account,target?.org,target?.cycle,target?.activity].join('/')} base={base} grants={profile.grants} target={target} onOpenMatrix={openMatrix}/>
    <IndividualPlans key={'plan-'+profile.account} base={base} grants={profile.grants}/>
    <IndividualMonitoring key={'monitor-'+profile.account} base={base} grants={profile.grants}/>
    <IndividualCommercial key={'commercial-'+profile.account} base={base} grants={profile.grants}/>
    <IndividualPartners key={'portfolio-'+profile.account} base={base} profile={profile}/>
    <IndividualAssessments key={[account,destination?.visit].join('/')} base={base} grants={profile.grants} target={destination}/>
    <IndividualParticipation key={'rh-'+profile.account} base={base} grants={profile.grants}/>{profile.grants.some(g=>['method_admin','method_reviewer'].includes(g.role)) && <MethodRegistry key={'methods-'+profile.account} access={methods} individual/>}<IndividualResources base={base} grants={profile.grants}/>
    <IndividualDirectory base={base} grants={profile.grants}/>
      {profile.grants.some(g=>['rumo_admin','commercial','finance','partner_admin','client_admin'].includes(g.role)) && <AuditPanel base={base} request={individualAPI}/>}
      {profile.grants.some(g=>g.role==='library_curator') && <LibraryPanel key={'curator-'+profile.account} base={base} profile={curatorProfile} request={individualAPI} label="Curadoria da biblioteca"/>}
      <NoticePanel base={base} request={individualAPI} label="Meus avisos"/><h3 data-area="acessos" data-label="Acessos ativos">Acessos ativos</h3>
      <ul>{profile.grants.map(g=><li key={g.organization+g.role}>{g.name} · {roleNames[g.role] || g.role}</li>)}</ul>
  </WorkspaceShell>;
}
