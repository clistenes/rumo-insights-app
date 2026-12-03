'use client';

import {useCallback,useEffect,useRef,useState} from 'react';

const roleNames={rumo_admin:'Administração Rumo',partner_admin:'Gestão da parceira',partner_consultant:'Consultoria',
  client_admin:'Administração da cliente',client_monitor:'Acompanhamento da coleta',cycle_reviewer:'Revisão técnica',effect_reviewer:'Revisão de eficácia',
  journey_member:'Equipe da Jornada',plan_member:'Equipe do plano',commercial:'Comercial',finance:'Financeiro',library_curator:'Curadoria',
  method_admin:'Administração metodológica',method_reviewer:'Revisão metodológica',support_directory:'Suporte',method_directory:'Consulta metodológica'};

export default function IndividualAccess({base}){
  const [profile,setProfile]=useState(null),[ready,setReady]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const query=useRef(null);
  const load=useCallback(async(signal)=>{
    try{
      const r=await fetch(new URL('/auth/session',base),{credentials:'include',cache:'no-store',signal});
      if(r.status===401){if(!signal.aborted){setProfile(null);setMessage('');}return;}
      if(!r.ok)throw new Error('Falha ao consultar o acesso individual.');
      const user=await r.json();if(!signal.aborted){setProfile(user);setMessage('');}
    }catch(e){if(!signal.aborted){setProfile(null);setMessage(e.message);}}
    finally{if(!signal.aborted)setReady(true);}
  },[base]);
  useEffect(()=>{
    function refresh(){query.current?.abort();query.current=new AbortController();load(query.current.signal);}
    refresh();window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);
    return ()=>{query.current?.abort();window.removeEventListener('focus',refresh);window.removeEventListener('pageshow',refresh);};
  },[load]);
  async function logout(all){
    query.current?.abort();setBusy(true);
    try{
      const r=await fetch(new URL(all?'/auth/logout-all':'/auth/logout',base),{method:'POST',credentials:'include'});
      if(!r.ok)throw new Error('Falha ao encerrar a sessão. Tente novamente.');
      setProfile(null);setMessage(all?'Sessões da plataforma encerradas em todos os dispositivos.':'Sessão da plataforma encerrada.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <section aria-label="Acesso individual"><h2>Acesso individual</h2>
    {!ready && <p>Consultando sessão…</p>}
    {ready && !profile && <form action={new URL('/auth/login',base).href} method="post">
      <button>Entrar com minha conta</button></form>}
    {profile && <><p>{profile.name}</p><h3>Acessos ativos</h3>
      <ul>{profile.grants.map(g=><li key={g.organization+g.role}>{g.name} · {roleNames[g.role] || g.role}</li>)}</ul>
      <button disabled={busy} onClick={()=>logout(false)}>Sair deste dispositivo</button>
      <button disabled={busy} onClick={()=>logout(true)}>Sair de todos os dispositivos</button>
    </>}{message && <p role="status">{message}</p>}</section>;
}
