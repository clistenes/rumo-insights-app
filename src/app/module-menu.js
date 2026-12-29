'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';

const Menu = createContext([]);
const VisitIds = createContext(null);

export function useJourneyVisitIds(){return useContext(VisitIds);}

export function useModule(code) {
  return useContext(Menu).find(entry => entry.code === code);
}

export function CompanyModules({ base, profile, org, children,request=demoRequest }) {
  const visits=useRef(new Map());
  const [menu, setMenu] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let last = 0;
    async function refresh() {
      const sequence = ++last;
      try {
        const data = await request(base,profile,`/organizations/${org}/modules`,{signal:controller.signal});
        if (!controller.signal.aborted && sequence === last) {setMenu(data);setError('');}
      } catch (e) { if (!controller.signal.aborted && sequence === last) {setMenu(null);setError(e.message);} }
    }
    refresh();
    window.addEventListener('focus', refresh);window.addEventListener('rumo-menu-published',refresh);
    const timer = setInterval(refresh,15000);
    return () => {controller.abort();window.removeEventListener('focus',refresh);window.removeEventListener('rumo-menu-published',refresh);clearInterval(timer);};
  }, [base,profile,org,request]);
  return <VisitIds.Provider value={visits.current}><Menu.Provider value={menu || []}>
    {!menu && <p role="status">{error || 'Consultando módulos da empresa…'}</p>}
    {children}</Menu.Provider></VisitIds.Provider>;
}

export function ModulePanels({ panels, labels = {} }) {
  return useContext(Menu).map(m => panels[m.code] ? <div key={m.code} data-area={m.code} data-label={labels[m.code] || m.label}>{panels[m.code](m.label)}</div> : null);
}

export default function ModuleDesk({ base,profile,organizations,request=demoRequest }) {
  const [open,setOpen] = useState(false);
  return <details onToggle={e => {if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}>
    <summary>Módulos e menus</summary>
    {open && <Editor request={request} base={base} profile={profile} companies={organizations.filter(o => o.kind==='client')}/>}
  </details>;
}

function Editor({ base,profile,companies,request }) {
  const [view,setView] = useState(null);
  const [plans,setPlans] = useState([]);
  const [rules,setRules] = useState({});
  const [dirty,setDirty] = useState(false);
  const [company,setCompany] = useState('');
  const [previous,setPrevious] = useState('');
  const [preview,setPreview] = useState(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [reload,setReload] = useState(0);
  const path = '/commercial/modules';
  useEffect(() => {
    const controller = new AbortController();
    const opts = {signal:controller.signal};
    Promise.all([request(base,profile,path,opts),request(base,profile,'/commercial/plans',opts)])
      .then(([data,catalog]) => {if(!controller.signal.aborted){setView(data);setRules(data.rules);setPlans(catalog);setDirty(false);}})
      .catch(e => {if(!controller.signal.aborted)setMessage(e.message);});
    return () => controller.abort();
  }, [base,profile,reload,request]);

  function change(key,field,value) {
    setDirty(true);setPreview(null);
    setRules(last => ({...last,[key]:{...last[key],[field]:value}}));
  }
  async function submit(operation,extra={}) {
    setBusy(true);setMessage('');
    try {
      const result=await request(base,profile,path,{method:'POST',body:{operation,revision:view.revision,...extra}});
      if(operation==='preview')setPreview(result);
      else {if(operation!=='draft')window.dispatchEvent(new Event('rumo-menu-published'));setPreview(null);setPrevious('');setReload(n=>n+1);setMessage(operation==='draft'?'Rascunho registrado.':'Configuração publicada.');}
    } catch(e){setMessage(e.message);}
    finally{setBusy(false);}
  }
  return <>
    <p role="status">{message}</p>
    {view && <>
      <p>Revisão {view.revision} · {view.state==='draft'?'Rascunho':'Publicada'}</p>
      <form onSubmit={e=>{e.preventDefault();submit('draft',{rules});}}>
        {view.modules.map(m => {
          const r=rules[m.code] || {};
          return <details key={m.code}><summary>{m.section} · {r.label || m.label}{m.essential?' · essencial':''}</summary>
            <label>Nome exibido <input value={r.label ?? m.label} maxLength={100} onChange={e=>change(m.code,'label',e.target.value)}/></label>
            <label>Ordem no grupo <input type="number" min="0" max="999" required value={r.position ?? m.position}
              onChange={e=>change(m.code,'position',Number(e.target.value))}/></label>
            {m.parent && <p>Depende de {view.modules.find(x=>x.code===m.parent)?.label}.</p>}
            {!m.essential && <>
              <label><input type="checkbox" checked={!!r.hidden} onChange={e=>change(m.code,'hidden',e.target.checked)}/>Ocultar módulo</label>
              <label>Disponível para o plano <select value={r.plan || ''} onChange={e=>change(m.code,'plan',e.target.value)}>
                <option value="">Todos</option>{plans.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
              <label>Disponível para a empresa <select value={r.company || ''} onChange={e=>change(m.code,'company',e.target.value)}>
                <option value="">Todas</option>{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            </>}
          </details>;
        })}
        <button disabled={busy || !dirty}>Salvar rascunho</button>
      </form>
      <label>Empresa para a prévia <select value={company} onChange={e=>{setCompany(e.target.value);setPreview(null);}}>
        <option value="">Escolha a empresa</option>{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <button disabled={busy||dirty||!company} onClick={()=>submit('preview',{company})}>Conferir menu da empresa</button>
      {preview && <ul>{preview.map(m=><li key={m.code}>{m.section} · {m.label} · {m.available?'Disponível':'Oculto'}</li>)}</ul>}
      <button disabled={busy||dirty||view.state!=='draft'} onClick={()=>submit('publish')}>Publicar rascunho</button>
      <label>Publicação anterior <select value={previous} onChange={e=>setPrevious(e.target.value)}><option value="">Escolha uma versão</option>
        {view.published.filter(v=>v.revision<view.revision).map(v=><option key={v.revision} value={v.revision}>Versão {v.revision} · {new Date(v.at).toLocaleString('pt-BR')}</option>)}</select></label>
      <button disabled={busy||dirty||!previous} onClick={()=>submit('restore',{restore:Number(previous)})}>Restaurar publicação</button>
    </>}
  </>;
}
