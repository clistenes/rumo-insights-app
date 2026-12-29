'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import logo from './brand/rumo-cor.png';
import white from './brand/rumo-branco.png';
import icons from './menu-icons';

export function Entry({children, area = 'Área do cliente'}) {
  return <main className="login"><section className="card">
    <div className="logo"><img src={logo.src} alt="Rumo Insights"/><span>{area}</span></div>
    {children}
  </section></main>;
}

export function PublicHeader({children}) {
  return <header className="resp-top"><div className="in">
    <img src={white.src} alt="Rumo Insights"/><span>{children}</span>
  </div></header>;
}

// Preserve the configured names and order inside each group. Only rendered
// modules become destinations. Multiple cycles share one entry with a chooser.
const groups = [
  ['Visão geral', {home:'home', v8dashboard:'res', v7journey:'home'}],
  ['Avaliação', {ciclo:'link', resultados:'res', escuta:'evi', instrumento:'ins'}],
  ['Gestão de riscos', {inventario:'inv', plano:'pla', v7monitor:'pla', v8comparar:'res', v8pulso:'ins', v8library:'pla'}],
  ['Documentação', {fiscal:'fis', relatorio:'rel', evidencias:'evi'}],
  ['Configurações', {empresa:'emp', acessos:'usr', autorizacoes:'fis', notif:'met', auditoria:'aud', v7config:'emp', v7method:'met', notas:'met'}],
  ['Apoio técnico', {metodo:'met', v7help:'met'}],
];

function destinations(root, published) {
  const areas = new Map();
  const targets = root.querySelectorAll('[data-area], :scope > details, :scope > section[aria-label="Painel da empresa"] > details');
  for (const element of targets) {
    if (element.matches(':empty') || element.closest('[hidden]')) continue;
    const label = element.dataset.label || element.querySelector(':scope > summary, :scope > h2, :scope > h3')?.textContent;
    if (!label) continue;
    const code = element.dataset.area || 'v7config';
    // An article's results button opens the company-wide results desk.
    if (code === 'resultados' && element.querySelector(':scope > button') &&
        root.querySelector(':scope > [data-area="resultados"] > details')) continue;
    if (element.hasAttribute('data-assessment-products')) {
      for (const [product, title] of [['results','Resultados do questionário'],['matrix','Matriz de risco']]) {
        const key = code + '/' + product;
        areas.set(key, {key, label:title, code, product, nodes:[element]});
      }
      continue;
    }
    const key = code + '/' + label;
    if (!areas.has(key)) areas.set(key, {key, label, code, nodes:[]});
    areas.get(key).nodes.push(element);
  }
  const entries=[...areas.values()];
  if(!published)return entries;
  const order=new Map(published.map((item,i)=>[item.code,i]));
  const options=new Map(published.map(item=>[item.code,item]));
  const ordered=[];
  for(const entry of entries){
    const code=entry.product==='matrix'?'inventario':entry.code;
    const config=options.get(code);
    // Central and partner tools use their own grants, independent of the client's plan.
    const scoped=entry.nodes.every(node=>node.closest('[data-area="v8dashboard"]') || node.matches('[data-assessment-products]'));
    if(scoped && !config && !['v8dashboard','v7config','autorizacoes'].includes(code))continue;
    if(config?.renamed && scoped){
      const siblings=entries.filter(other=>other.code===code && !other.product);
      entry.label=siblings.length>1?config.label+' · '+entry.label:config.label;
    }
    entry.order=order.get(code) ?? Infinity;
    ordered.push(entry);
  }
  return ordered.sort((a,b)=>a.order-b.order);
}

function MenuGroup({title, children, current}) {
  const ref = useRef(null);
  useEffect(() => { ref.current.open = Boolean(current); }, [current]);
  return <details ref={ref}><summary>{title}</summary>{children}</details>;
}

export default function WorkspaceShell({name, title, description, context, actions, children, demo, published}) {
  const root = useRef(null);
  const [entries, setEntries] = useState([]);
  const [selected, setSelected] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [choose, setChoose] = useState('');
  const [page, setPage] = useState(null);
  const heading = useRef(null);
  const toggle = useRef(null);
  useEffect(() => {
    const node = root.current;
    function update() {
      const next = destinations(node,published);
      setEntries(old => old.length === next.length && old.every((entry, i) => entry.key === next[i].key && entry.label === next[i].label &&
        entry.nodes.length === next[i].nodes.length && entry.nodes.every((n, j) => n === next[i].nodes[j])) ? old : next);
    }
    const observer = new MutationObserver(update);
    observer.observe(node, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['data-label','hidden']});
    update();
    const showAll = () => {setPage(null);setSelected('');setChoose('');};
    window.addEventListener('hashchange', showAll, true);
    window.addEventListener('rumo-open-results', showAll, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('hashchange', showAll, true);
      window.removeEventListener('rumo-open-results', showAll, true);
    };
  }, [published]);
  // Keep forms mounted when switching views. If permissions remove the
  // selected panel, drop its heading and restore the remaining workspace.
  const current = page && (entries.find(entry=>entry.key===selected && entry.nodes.includes(page)) ||
    entries.find(entry => entry.nodes.includes(page)));
  useLayoutEffect(() => {
    if (!page) return;
    if (!current) {setPage(null); return;}
    page.setAttribute('data-current-panel', '');
    heading.current.focus({preventScroll:true});
    window.scrollTo(0,0);
    return () => page.removeAttribute('data-current-panel');
  }, [page, current?.key]);
  function go(entry, target) {
    if (!target && entry.nodes.length > 1) {
      setChoose(choose === entry.key ? '' : entry.key);
      return;
    }
    const node = target || entry.nodes[0];
    if (!root.current.contains(node)) return;
    if(entry.product) node.dispatchEvent(new CustomEvent('rumo-assessment-product',{detail:entry.product}));
    setSelected(entry.key);
    setExpanded(false);
    setChoose('');
    for (let el = node; el && el !== root.current; el = el.parentElement) {
      if (el.tagName === 'DETAILS') el.open = true;
    }
    // A cycle can show its metrics before the disclosure for the plan.
    const panel = node.matches('div[data-area]') && node.querySelector(':scope > details');
    if (panel) panel.open = true;
    if (entry.code === 'evidencias' && node.matches('button')) node.click();
    if (entry.code === 'v7journey') {
      node.querySelector('[data-journey-toggle][aria-expanded="false"]')?.click();
    }
    if (node.parentElement === root.current && node.matches('section,details,div') &&
        !['v8dashboard','ciclo'].includes(entry.code)) {
      if (page === node) {heading.current.focus();window.scrollTo(0,0);}
      setPage(node);
      return;
    }
    setPage(null);
    requestAnimationFrame(() => {
      if (!root.current?.contains(node)) return;
      const focus = node.matches('h2,h3,h4,button') ? node :
        node.querySelector('summary:not(.accessible),h2:not(.accessible),h3:not(.accessible),h4:not(.accessible),select,button') || node;
      if (focus.tabIndex < 0) focus.tabIndex = -1;
      focus.focus({preventScroll:true});
      node.scrollIntoView({block:'start'});
    });
  }
  const first = entries.find(e=>e.code==='v8dashboard') || entries.find(e=>e.code==='home') || entries[0];
  const destination = entries.find(e => e.key === selected);
  const active = destination?.key || first?.key;
  const inCycle = destination?.nodes.some(n => n.closest('[data-cycle]'));
  return <div className="app">
    <aside className={'side' + (expanded ? ' v8-open' : '')} onKeyDown={e => {
      if (e.key === 'Escape' && expanded) {setExpanded(false); toggle.current.focus();}
    }}>
      <div className="logo"><img src={white.src} alt="Rumo Insights"/><span>Gestão contínua</span></div>
      <button className="v8-nav-toggle" ref={toggle} type="button" aria-controls="menu" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>☰ Menu</button>
      <nav className="nav" id="menu" aria-label="Menu">
        <div className="sec">{name}</div>
        {groups.map(([group, paths]) => {
          const list = entries.filter(({code}) => Object.hasOwn(paths, code));
          if (!list.length) return null;
          return <MenuGroup key={group} title={group} current={list.find(e => e.key === active)?.key}>
            {list.map(entry => <div key={entry.key}>
              <button type="button" aria-current={entry.key === active ? 'location' : undefined}
                aria-expanded={entry.nodes.length > 1 ? choose === entry.key : undefined}
                onClick={() => go(entry)}>{icons[paths[entry.code]]}{entry.label}</button>
              {choose === entry.key && entry.nodes.map((node, i) => <button type="button" className="subitem" key={i}
                onClick={() => go(entry, node)}>{node.closest('article')?.querySelector('h4')?.textContent || entry.label + ' · ' + (i+1)}</button>)}
            </div>)}
          </MenuGroup>;
        })}
      </nav>
      <div className="side-foot"><span>{name}</span>{actions}</div>
    </aside>
    <main className="main">
      {context && <div className="v8-context">{context}</div>}
      <div className="topbar"><div><div className="eyebrow">Rumo Insights · {demo ? 'Demonstração' : 'Acesso individual'}</div>
        <h1 tabIndex={-1} ref={heading}>{current?.label || (inCycle ? destination.label : title)}</h1>{!current && !inCycle && description && <p>{description}</p>}</div>
        {(current || inCycle) && <button type="button" className="secondary" onClick={() => {
          setPage(null);setSelected('');heading.current.focus();
        }}>Voltar à visão geral</button>}
        {demo && <span className="demo">Dados fictícios</span>}
      </div>
      <div className="workspace" ref={root}>{children}</div>
    </main>
  </div>;
}
