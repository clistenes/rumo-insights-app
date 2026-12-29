'use client';

import CyclePicker from './cycle-picker';
import ComparisonReports from './comparison-reports';
import { useEffect, useRef, useState } from 'react';
import { request as demoRequest } from './demo-request';

const percent=(n) => n.toLocaleString('pt-BR',{maximumFractionDigits:2});
const colors=['#105c47','#864016','#2b547e','#742e65','#57571a','#42405f'];

export default function ComparisonPanel({ request=demoRequest,base,profile,org,label }){
  const [open,setOpen]=useState(false);
  return <details onToggle={(e) => {if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}>
    <summary>{label || 'Comparar ciclos da empresa'}</summary>
    {open && <Compare request={request} base={base} profile={profile} path={'/organizations/'+org+'/comparisons'}/>}
  </details>;
}
function Compare({ request,base,profile,path }){
  const [cycles,setCycles]=useState([]);
  const [loading,setLoading]=useState(true);
  const [left,setLeft]=useState('');
  const [right,setRight]=useState('');
  const [message,setMessage]=useState('');
  useEffect(() => {
    const c=new AbortController();
    request(base,profile,path,{signal:c.signal}).then((v) => {if(!c.signal.aborted)setCycles(v);})
      .catch((e) => {if(!c.signal.aborted)setMessage(e.message);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
    return () => c.abort();
  },[base,profile,path,request]);
  const followups=cycles.slice(cycles.findIndex((c) => c.id===left)+1);
  return <section><p role="status">{message}</p>
    {cycles.length>1 && <>
      <CyclePicker cycles={cycles.slice(0,-1)} label="Ciclo de referência" value={left} onSelect={id=>{setLeft(id);setRight('');}}/>
      {left && <CyclePicker key={left} cycles={followups} label="Ciclo de reavaliação" value={right} onSelect={setRight}/>}
    </>}
    {loading && <p role="status">Consultando ciclos…</p>}
    {!loading && cycles.length<2 && !message && <p>A comparação requer dois ciclos encerrados.</p>}
    {left && right && <Pair request={request} key={left+right} base={base} profile={profile} path={[path,left,right].join('/')}/>}
  </section>;
}
function Pair({ request,base,profile,path }){
  const [view,setView]=useState(null);
  const [message,setMessage]=useState('');
  const [reload,setReload]=useState(0);
  const [busy,setBusy]=useState(false);
  useEffect(() => {
    const c=new AbortController();
    setView(null);
    request(base,profile,path,{signal:c.signal}).then((v) => {if(!c.signal.aborted)setView(v);})
      .catch((e) => {if(!c.signal.aborted)setMessage(e.message);});
    return () => c.abort();
  },[base,profile,path,reload,request]);
  async function review(e){
    e.preventDefault();const fields=new FormData(e.currentTarget);setBusy(true);setMessage('');
    try{
      await request(base,profile,path,{method:'POST',body:{revision:view.history[0]?.revision||0,
        compatible:fields.get('context')==='yes',rationale:fields.get('rationale')}});
      setReload((n) => n+1);setMessage('Avaliação de contexto registrada.');
    }catch(err){setMessage(err.message);if(err.status===409)setReload((n) => n+1);}
    finally{setBusy(false);}
  }
  return <section><p role="status">{message}</p>
    <button disabled={busy} onClick={() => setReload((n) => n+1)}>Atualizar comparação</button>
    {view && <>
      <h4>{view.baseline} → {view.followup}</h4>
      {[...view.changes,...view.reasons].map((s) => <p key={s}>{s}</p>)}
      {view.canReview && <details><summary>Avaliar população e contexto</summary><form onSubmit={review}>
        <label>Condições de comparação<select name="context" defaultValue="" required><option value="">Selecione</option>
          <option value="yes">Comparáveis</option><option value="no">Incompatíveis</option></select></label>
        <label>Fundamento da avaliação<textarea name="rationale" maxLength={4000} required/></label><button disabled={busy}>Registrar avaliação</button>
      </form></details>}
      {view.history.length>0 && <details><summary>Histórico de comparabilidade</summary>{view.history.map((r) =>
        <p key={r.revision}>Revisão {r.revision} · {r.compatible?'Comparáveis':'Incompatíveis'} · {r.author}<br/>{r.rationale}</p>)}</details>}
      {view.metrics.length>0 && <><Metrics rows={view.metrics}/>
        <ComparisonReports key={view.basis} view={view} request={request} base={base} profile={profile} path={path}/>
      </>}
    </>}
  </section>;
}
function Metrics({ rows }){
  const scopes=[...new Map(rows.map((r) => [r.scope,r.scopeName]))];
  const [scope,setScope]=useState(scopes[0][0]);
  const groupRows=rows.filter((r) => r.scope===scope);
  const groups=[...new Set(groupRows.map((r) => r.group))];
  const [group,setGroup]=useState(groups[0]);
  const groupKey=groups.includes(group)?group:groups[0];
  const options=groupRows.filter((r) => r.group===groupKey);
  return <section><label>Abrangência<select value={scope} onChange={(e) => setScope(e.target.value)}>
    {scopes.map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
    <label>Indicadores<select value={groupKey} onChange={(e) => setGroup(e.target.value)}>
      {groups.map((g) => <option key={g}>{g}</option>)}</select></label>
    <MetricSelection key={scope+groupKey} options={options}/>
  </section>;
}
function MetricSelection({ options }){
  const [ids,setIDs]=useState([options[0].id]);
  const rows=options.filter((r) => ids.includes(r.id));
  return <><details><summary>Escolher fatores da comparação</summary>{options.map((r) => <label key={r.id}>
    <input type="checkbox" checked={ids.includes(r.id)} onChange={(e) => setIDs(e.target.checked?[...ids,r.id]:ids.filter((k) => k!==r.id))}/>{r.name}
  </label>)}</details>
    {rows.length>0 && <><Trend rows={rows}/><div style={{overflowX:'auto'}}><table><caption>Variação entre os ciclos</caption>
      <thead><tr><th>Fator</th><th>Referência</th><th>Reavaliação</th><th>Diferença em pontos percentuais</th></tr></thead>
      <tbody>{rows.map((r,i) => <tr key={r.id}><th scope="row"><span style={{color:colors[i%colors.length]}} aria-hidden="true">● </span>{r.name}</th>
        <td>{percent(r.from)}%</td><td>{percent(r.to)}%</td><td>{r.change>0?'+':''}{percent(r.change)} p.p.</td></tr>)}</tbody></table></div></>}
  </>;
}
function Trend({ rows }){
  const ref=useRef(null);
  useEffect(() => {
    const canvas=ref.current;
    function draw(){
      const w=canvas.clientWidth,h=195,scale=window.devicePixelRatio||1;
      if(!w)return;
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
      const left=62,right=w-64,y=(v) => 160-v*1.4;
      ctx.font='12px sans-serif';ctx.lineWidth=1;
      for(const value of [0,50,100]){
        ctx.fillStyle='#34433e';ctx.textAlign='left';ctx.fillText(value+'%',3,y(value)+4);
        ctx.strokeStyle='#d2dad5';ctx.beginPath();ctx.moveTo(left,y(value));ctx.lineTo(right,y(value));ctx.stroke();
      }
      ctx.textAlign='center';ctx.fillText('Referência',left,188);ctx.fillText('Reavaliação',right,188);
      rows.forEach((r,i) => {
        ctx.strokeStyle=ctx.fillStyle=colors[i%colors.length];ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(left,y(r.from));ctx.lineTo(right,y(r.to));ctx.stroke();
        for(const [x,v] of [[left,r.from],[right,r.to]]){ctx.beginPath();ctx.arc(x,y(v),4,0,Math.PI*2);ctx.fill();}
      });
    }
    const observer=new ResizeObserver(draw);observer.observe(canvas);draw();
    return () => observer.disconnect();
  },[rows]);
  return <canvas ref={ref} aria-hidden="true" style={{display:'block',width:'100%',maxWidth:600,height:195}}/>;
}
