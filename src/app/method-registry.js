'use client';

import { useEffect, useRef, useState } from 'react';

import MethodExtraction from './method-extraction';
import NativeMethod from './native-method';

const stateNames={draft:'Rascunho',reviewed:'Revisado',published:'Publicado'};
async function sourceFile(file){
  if(!file?.size)return null;
  if(file.size>4194304)throw new Error('Cada original pode ter até 4 MiB.');
  const data=await new Promise((done,fail) => {const reader=new FileReader();reader.onerror=fail;reader.onload=() => done(reader.result.split(',')[1]);reader.readAsDataURL(file);});
  return {name:file.name,data};
}
export default function MethodRegistry({access,individual=false}){
  const [open,setOpen]=useState(false);
  return <details data-area="instrumento" onToggle={(e) => {if(e.currentTarget===e.target)setOpen(e.currentTarget.open);}}>
    <summary>Governança e importação de instrumentos</summary>
    {open && <Methods access={access} individual={individual}/>}
  </details>;
}
function Methods({access,individual}){
  const [view,setView]=useState(null);
  const [selected,setSelected]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  const attempt=useRef(null);
  useEffect(() => {
    const c=new AbortController();
    access('',{signal:c.signal}).then((v) => {if(!c.signal.aborted)setView(v);})
      .catch((e) => {if(!c.signal.aborted){setMessage(e.message);setView(null);}});
    const timer=individual?setInterval(()=>setVersion(n=>n+1),30000):null;
    return () => {clearInterval(timer);c.abort();};
  },[access,individual,version]);
  async function save(path,body){
    setBusy(true);setMessage('');
    try{await access(path,{method:'POST',body});setVersion((v) => v+1);setMessage('Versão registrada.');return true;}
    catch(e){setMessage(e.message);if(e.status===409)setVersion((v) => v+1);return false;}
    finally{setBusy(false);}
  }
  async function create(e){
    e.preventDefault();const f=e.currentTarget;const fields=new FormData(f);
    try{
      const questionnaire=await sourceFile(fields.get('questionnaire')),manual=await sourceFile(fields.get('manual'));
      const key=JSON.stringify([fields.get('name'),questionnaire,manual]);
      if(attempt.current?.key!==key)attempt.current={key,id:crypto.randomUUID()};
      const id=attempt.current.id;
      if(await save('',{id,name:fields.get('name'),questionnaire,manual})){setSelected(id);attempt.current=null;f.reset();}
    }catch(err){setMessage(err.message);}
  }
  const proposal=view?.proposals.find((p) => p.id===selected);
  return <section><p role="status">{message}</p>
    {individual && view && <NativeMethod access={access} roles={view.roles} readFile={sourceFile}/>}
    {view?.roles.edit && <details><summary>Criar proposta de instrumento</summary><form onSubmit={create}>
      <label>Nome do instrumento<input name="name" required maxLength={200}/></label>
      <label>Questionário original<input type="file" name="questionnaire" required/></label>
      <label>Manual técnico<input type="file" name="manual"/></label>
      <p>Arquivos JSON estruturados podem preencher o rascunho. Confira cada item, fórmula e referência no original.</p>
      {individual && <p>TXT em UTF-8 e DOCX permitem revisar linhas e parágrafos do texto principal por regras locais. Confira o arquivo original, inclusive tabelas, figuras, fórmulas e cabeçalhos. Uma proposta do catálogo não altera o questionário do ciclo COPSOQ II-Br.</p>}
      <button disabled={busy}>Guardar proposta</button></form></details>}
    {view && <label>Instrumento<select value={selected} onChange={(e) => {setSelected(e.target.value);setMessage('');}}>
      <option value="">Selecione</option>{view.proposals.map((p) => <option key={p.id} value={p.id}>{p.name} · {stateNames[p.state]}</option>)}</select></label>}
    {proposal && <Method key={proposal.id+'-'+proposal.revision} p={proposal} individual={individual} canSuggest={view.canSuggest} access={access} roles={view.roles}
      busy={busy} save={save} setMessage={setMessage}/>}
  </section>;
}
const newItem=()=>({id:'',text:'',reference:'',options:[]});
const newDimension=()=>({id:'',name:'',reference:'',items:[],operation:'',decimals:null,interpretation:'',bands:[]});
const newExample=()=>({reference:'',answers:{},expected:{}});
const replace=(rows,index,next) => rows.map((r,i) => i===index?next:r);
function Method({ p,individual,canSuggest,access,roles,busy,save,setMessage }){
  const [def,setDef]=useState({...p.definition,items:p.definition.items||[],dimensions:p.definition.dimensions||[],examples:p.definition.examples||[]});
  const [rights,setRights]=useState(p.rights);
  const [manual,setManual]=useState(null);
  const [issues,setIssues]=useState(null);
  const writable=roles.edit && p.state!=='published';
  const update=(key,index,value) => setDef({...def,[key]:replace(def[key],index,value)});
  const add=(key,value) => setDef({...def,[key]:[...def[key],value]});
  const remove=(key,index) => setDef({...def,[key]:def[key].filter((_,i) => index!==i)});
  async function download(f){
    try{
      const blob=await access('/'+p.id+'/sources/'+f.kind,{binary:true});
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=f.name;a.click();setTimeout(() => URL.revokeObjectURL(url),1000);
    }catch(err){setMessage(err.message);}
  }
  async function persist(){
    try{await save('/'+p.id,{operation:'save',revision:p.revision,rights,definition:def,manual:await sourceFile(manual)});}
    catch(e){setMessage(e.message);}
  }
  async function check(){
    try{const v=await access('/'+p.id,{method:'POST',body:{operation:'check',revision:p.revision}});setIssues(v.issues);}
    catch(e){setMessage(e.message);}
  }
  return <article><h4>{p.name} · revisão {p.revision} · {stateNames[p.state]}</h4>
    {p.sources.map((f) => <p key={f.kind}><button onClick={() => download(f)}>Baixar {f.name}</button> <small style={{overflowWrap:'anywhere'}}>SHA-256 {f.sha256}</small></p>)}
    <fieldset disabled={!writable||busy}><legend>Critérios documentados</legend>
      {canSuggest && p.state==='draft' && p.sources.filter(f => /\.txt$/i.test(f.name) || individual && /\.docx$/i.test(f.name)).map(file =>
        <MethodExtraction individual={individual} key={file.kind} proposal={p} kind={file.kind} access={access} definition={def} setDefinition={setDef} />)}
      {!p.sources.some((f) => f.kind==='manual') && <label>Acrescentar manual técnico<input type="file" onChange={(e) => setManual(e.target.files[0])}/></label>}
      <label>Direitos de uso e referência<textarea value={rights} onChange={(e) => setRights(e.target.value)}/></label>
      <details><summary>Itens e opções · {def.items.length}</summary>
        {def.items.map((item,i) => {
          const set=(patch) => update('items',i,{...item,...patch});const opts=item.options||[];
          return <fieldset key={i}><legend>Item {i+1}</legend>
            <label>Identificador<input value={item.id} onChange={(e) => set({id:e.target.value})}/></label>
            <label>Texto do item<textarea value={item.text} onChange={(e) => set({text:e.target.value})}/></label>
            <label>Localização no questionário<input value={item.reference} onChange={(e) => set({reference:e.target.value})}/></label>
            {opts.map((opt,j) => <div key={j}><label>Opção {j+1}<input value={opt.label} onChange={(e) => set({options:replace(opts,j,{...opt,label:e.target.value})})}/></label>
              <label>Pontuação<input type="number" step="any" value={opt.score??''} onChange={(e) => set({options:replace(opts,j,{...opt,score:e.target.value===''?null:Number(e.target.value)})})}/></label>
              <button onClick={() => set({options:opts.filter((_,k) => k!==j)})}>Retirar opção</button></div>)}
            <button onClick={() => set({options:[...opts,{label:'',score:null}]})}>Adicionar opção</button>
            <button onClick={() => remove('items',i)}>Retirar item</button>
          </fieldset>;
        })}
        <button onClick={() => add('items',newItem())}>Adicionar item</button>
      </details>
      <details><summary>Dimensões e fórmulas · {def.dimensions.length}</summary>
        {def.dimensions.map((dim,i) => <Dimension key={i} d={dim} items={def.items} set={(patch) => update('dimensions',i,{...dim,...patch})} remove={() => remove('dimensions',i)}/>)}
        <button onClick={() => add('dimensions',newDimension())}>Adicionar dimensão</button>
      </details>
      <details><summary>Gabaritos · {def.examples.length}</summary>
        {def.examples.map((ex,i) => <Example key={i} ex={ex} def={def} set={(patch) => update('examples',i,{...ex,...patch})} remove={() => remove('examples',i)}/>)}
        <button onClick={() => add('examples',newExample())}>Adicionar gabarito</button>
      </details>
      {writable && <button onClick={persist}>Salvar critérios em rascunho</button>}
    </fieldset>
    <button onClick={check}>Verificar revisão salva e gabaritos</button>
    {issues && <div role="status">{issues.length?issues.map((s,i) => <p key={i}>{s}</p>):'Gabaritos conferidos. Nenhuma lacuna detectada nesta revisão.'}</div>}
    {roles.review && p.state==='draft' && <button disabled={busy} onClick={() => save('/'+p.id,{operation:'review',revision:p.revision})}>Registrar revisão independente</button>}
    {roles.edit && p.state==='reviewed' && <button disabled={busy} onClick={() => save('/'+p.id,{operation:'publish',revision:p.revision})}>Publicar no catálogo metodológico</button>}
    <details><summary>Histórico do instrumento</summary>{p.history.map((r) => <p key={r.revision}>Revisão {r.revision} · {stateNames[r.state]} · {r.author} · {new Date(r.at).toLocaleString('pt-BR')}</p>)}</details>
  </article>;
}
function Dimension({ d,items,set,remove }){
  const bands=d.bands||[];
  return <fieldset><legend>{d.name||'Dimensão'}</legend>
    <label>Identificador<input value={d.id} onChange={(e) => set({id:e.target.value})}/></label>
    <label>Nome<input value={d.name} onChange={(e) => set({name:e.target.value})}/></label>
    <label>Referência da regra no manual<input value={d.reference} onChange={(e) => set({reference:e.target.value})}/></label>
    {items.filter((item) => item.id).map((item,i) => <label key={i}><input type="checkbox" checked={(d.items||[]).includes(item.id)}
      onChange={(e) => set({items:e.target.checked?[...(d.items||[]),item.id]:d.items.filter((id) => id!==item.id)})}/>{item.id} · {item.text}</label>)}
    <label>Fórmula documentada<select value={d.operation} onChange={(e) => set({operation:e.target.value})}>
      <option value="">Pendente</option><option value="sum">Soma</option><option value="mean">Média</option>
      {d.operation && !['sum','mean'].includes(d.operation) && <option value={d.operation}>{d.operation} · exige extensão do motor</option>}
    </select></label>
    <label>Casas decimais<input type="number" min="0" max="12" value={d.decimals??''} onChange={(e) => set({decimals:e.target.value===''?null:Number(e.target.value)})}/></label>
    <label>Interpretação<select value={d.interpretation} onChange={(e) => set({interpretation:e.target.value,bands:[]})}>
      <option value="">Pendente</option><option value="score_only">Somente escore</option><option value="bands">Faixas do manual</option>
    </select></label>
    {d.interpretation==='bands' && <>{bands.map((b,i) => <div key={i}><label>Faixa<input value={b.label} onChange={(e) => set({bands:replace(bands,i,{...b,label:e.target.value})})}/></label>
      <label>Limite superior inclusivo, vazio para a última faixa<input type="number" step="any" value={b.through??''}
        onChange={(e) => set({bands:replace(bands,i,{...b,through:e.target.value===''?null:Number(e.target.value)})})}/></label>
      <button onClick={() => set({bands:bands.filter((_,j) => j!==i)})}>Retirar faixa</button></div>)}
      <button onClick={() => set({bands:[...bands,{through:null,label:''}]})}>Adicionar faixa</button></>}
    <button onClick={remove}>Retirar dimensão</button>
  </fieldset>;
}
function Example({ ex,def,set,remove }){
  return <fieldset><legend>Gabarito documentado</legend>
    <label>Referência do gabarito<input value={ex.reference} onChange={(e) => set({reference:e.target.value})}/></label>
    {def.items.filter((i) => i.id).map((item,i) => <label key={i}>Resposta de {item.id}<select value={ex.answers?.[item.id]??''} onChange={(e) => {
      const answers={...ex.answers};if(e.target.value==='')delete answers[item.id];else answers[item.id]=Number(e.target.value);set({answers});
    }}><option value="">Selecione</option>{(item.options||[]).map((o,j) => <option key={j} value={j}>{o.label}</option>)}</select></label>)}
    {def.dimensions.filter((d) => d.id).map((d,i) => {
      const val=ex.expected?.[d.id]||{};const expected=(patch) => set({expected:{...ex.expected,[d.id]:{...val,...patch}}});
      return <div key={i}><label>Escore esperado · {d.name}<input type="number" step="any" value={val.score??''} onChange={(e) => expected({score:e.target.value===''?null:Number(e.target.value)})}/></label>
        {d.interpretation==='bands' && <label>Faixa esperada<input value={val.band||''} onChange={(e) => expected({band:e.target.value})}/></label>}</div>;
    })}
    <button onClick={remove}>Retirar gabarito</button>
  </fieldset>;
}
