'use client';

import {useState} from 'react';
import {individualJSON,useRecord} from './individual-request';

const stages={
  recommend:'Recomendação técnica',submit:'Proposta da empresa',support:'Parecer favorável',
  oppose:'Parecer divergente',approve:'Aprovação da empresa',reject:'Proposta recusada pela empresa',
};
const actions={
  recommend:'Registrar recomendação',submit:'Enviar para revisão técnica',support:'Emitir parecer favorável',
  oppose:'Registrar discordância técnica',approve:'Aprovar e assumir medida',reject:'Recusar proposta',
};

export default function PlanOpinions({base,path,editable,technical=false,preliminary=[],refresh}){
  const [version,setVersion]=useState(0);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const {data,message}=useRecord(base,path,version);
  async function record(body){
    setBusy(true);setNotice('');
    try{
      await individualJSON(base,path,{method:'POST',body});
      setNotice(stages[body.stage]+' · registro salvo.');
      setVersion(v=>v+1);
      if(body.stage==='approve')await refresh?.();
      return true;
    }catch(error){
      setNotice(error.message);
      if([403,404,409].includes(error.status))setVersion(v=>v+1);
      return false;
    }finally{setBusy(false);}
  }
  return <details>
    <summary>Pareceres e aprovação de medidas{data?.length?' ('+data.length+')':''}</summary>
    <p>A equipe técnica recomenda. A empresa revisa a proposta e solicita um parecer. Só a aprovação final da empresa inclui a medida no Plano. Uma mudança posterior exige novo parecer.</p>
    <p role="status">{notice||message||(!data?'Consultando propostas…':'')}</p>
    {technical && editable && data && <details><summary>Recomendar nova medida</summary>
      <Decision stage="recommend" busy={busy} record={record}/>
    </details>}
    {data?.length===0 && <p>Nenhuma proposta técnica neste ciclo.</p>}
    {data?.map(item=>{
      const current=item.history[0],state=current.stage;
      const previous=item.history.find(h=>h.stage==='approve');
      const canSubmit=state!=='submit' && (state!=='reject'||previous);
      return <article key={item.id}>
        <h5>{current.title}</h5>
        <p>{item.kind==='partner'?'Consultoria parceira':'Equipe técnica'} · <strong>{stages[state]}</strong></p>
        <p>{current.rationale}</p>
        {current.hazards.map(h=><p key={h.id}>{h.location} · {h.observation}</p>)}
        {previous && <p>Em vigor · {previous.title} · versão {previous.decisionRevision}</p>}
        {state==='submit' && <p>Aguardando parecer técnico.</p>}
        <details><summary>Histórico da proposta</summary>
          {item.history.map(h=><section key={h.revision}>
            <strong>{h.revision} · {stages[h.stage]}</strong>
            <p>{h.author} · {new Date(h.at).toLocaleString('pt-BR')}</p>
            <p>{h.title}</p><p>{h.rationale}</p>
            {h.hazards.map(hazard=><p key={hazard.id}>{hazard.location} · {hazard.observation}</p>)}
          </section>)}
        </details>
        {editable && technical && state==='submit' && <Decision item={item} stage="opinion" busy={busy} record={record}/>}
        {editable && !technical && <>
          {canSubmit && <details><summary>{state==='recommend'?'Revisar recomendação':'Propor alteração e pedir novo parecer'}</summary>
            <Decision item={item} stage="submit" busy={busy} record={record} preliminary={preliminary}/>
          </details>}
          {['support','oppose'].includes(state) && <details><summary>Decidir após o parecer</summary>
            {state==='oppose' && <p>A revisão técnica registrou discordância. Justifique a decisão final da empresa. O parecer será preservado.</p>}
            <Decision item={item} stage="approve" busy={busy} record={record}/>
          </details>}
          {['recommend','submit','support','oppose'].includes(state) && <details><summary>Recusar proposta</summary>
            <Decision item={item} stage="reject" busy={busy} record={record}/>
          </details>}
        </>}
      </article>;
    })}
  </details>;
}

function Decision({item,stage,busy,record,preliminary=[]}){
  const source=item?.history[0];
  const [draft,setDraft]=useState(null);
  const step=draft || source;
  const stale=draft && source?.revision!==draft.revision;
  const original=item?.history.find(h=>h.stage==='approve')?.hazards || [];
  const writable=stage==='recommend'||stage==='submit';
  async function submit(e){
    e.preventDefault();
    if(stale || busy)return;
    const form=e.currentTarget,fields=new FormData(form);
    const body={id:item?.id||crypto.randomUUID(),stage:stage==='opinion'?fields.get('opinion'):stage,
      revision:step?.revision||0,rationale:fields.get('rationale')};
    if(writable){
      body.title=fields.get('title');
      body.hazards=[...new Set([...original.map(h=>h.id),...fields.getAll('hazards')])];
    }
    if(await record(body)){form.reset();setDraft(null);}
  }
  return <form key={step?.revision||0} onSubmit={submit} onChange={()=>setDraft(step||{revision:0})}
    data-editor-pending={draft?'true':undefined}>
    {writable && <label>Medida proposta<textarea name="title" required maxLength={1000} defaultValue={step?.title||''}/></label>}
    {stage==='submit' && preliminary.length>0 && <fieldset><legend>Perigos do levantamento preliminar</legend>
      {preliminary.map(h=><label key={h.id}><input type="checkbox" name="hazards" value={h.id}
        disabled={original.some(link=>link.id===h.id)}
        defaultChecked={original.some(link=>link.id===h.id)||step?.hazards.some(link=>link.id===h.id)}/>
        {h.location} · {h.observation}</label>)}
    </fieldset>}
    {stage==='opinion' && <label>Parecer técnico<select name="opinion" required defaultValue="">
      <option value="" disabled>Escolha o parecer</option>
      <option value="support">Favorável</option><option value="oppose">Divergente</option>
    </select></label>}
    <label>Fundamentação<textarea name="rationale" maxLength={2000} required/></label>
    {stale && <p role="alert">A proposta recebeu outra revisão. Confira o histórico antes de descartar sua edição.
      <button type="button" onClick={()=>setDraft(null)}>Carregar revisão atual</button></p>}
    <button disabled={busy||stale}>{stage==='opinion'?'Registrar parecer':actions[stage]}</button>
  </form>;
}
