'use client';

import {useRef,useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {DraftSettings} from './cycle-settings';
import {ScopeEditor} from './structure-panel';
import {individualAPI,individualJSON,useRecord} from './individual-request';

const prompts={suspend:'Suspender a coleta e interromper o recebimento de respostas?',close:'Encerrar esta coleta e iniciar a apuração?',
  'revoke-invites':'Revogar todos os convites deste ciclo?', 'rotate-invite':'Substituir o convite coletivo deste ciclo?',
  'sector-invite':'Gerar um convite para o setor e substituir o anterior?', 'cancel-schedule':'Cancelar a abertura agendada e revogar seus convites?'};
const links=['test','open','schedule','rotate-invite','sector-invite'];
const states={draft:'Em preparação',scheduled:'Agendada',open:'Aberta',suspended:'Suspensa',closed:'Encerrada'};
function inviteKey(){
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export default function IndividualCollection({base,path,refresh,org}){
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[link,setLink]=useState(null);
  const {data}=useRecord(base,path,version);
  const pending=useRef(null);
  async function run(action,fields={}){
    if(prompts[action] && !window.confirm(prompts[action]))return;
    const key=JSON.stringify([action,fields]);
    if(pending.current?.key!==key){
      const body={action,id:crypto.randomUUID(),...fields};
      if(prompts[action])body.confirmed=true;
      if(links.includes(action))body.inviteKey=inviteKey();
      pending.current={key,body};
    }
    setBusy(true);setMessage('');
    try{
      const result=await individualJSON(base,path,{method:'POST',body:pending.current.body});
      pending.current=null;
      const url=result.token?new URL('/coleta/#convite='+result.token,window.location.origin).href:null;
      setLink(url?{url,kind:action==='test'?'Convite de teste':action==='sector-invite'?'Convite do setor':'Convite coletivo'}:null);
      setMessage('Operação registrada.');refresh();
    }catch(e){setMessage(e.message);}finally{setBusy(false);setVersion(v=>v+1);}
  }
  async function saveDraft(endpoint,body){
    setBusy(true);
    try{
      await individualJSON(base,path.replace(/commands$/,endpoint),{method:'POST',body});
      setMessage(endpoint==='scope'?'Abrangência atualizada.':'Configuração do questionário atualizada.');refresh();return true;
    }catch(e){setMessage(e.message);return false;}finally{setBusy(false);setVersion(v=>v+1);}
  }
  if(!data)return null;
  const state=data.status, collecting=state==='open' || state==='suspended';
  return <details data-area="ciclo"><summary>Gerenciar coleta</summary><fieldset disabled={busy}>
    <legend>{data.expired && collecting?'Prazo vencido':states[state]}</legend>
    <p>Prazo · {new Date(data.deadline).toLocaleString('pt-BR')}</p>
    {data.scheduled && state==='scheduled' && <p>Abertura prevista · {new Date(data.scheduled).toLocaleString('pt-BR')}</p>}
    {data.test && <p>Teste aberto · {data.test.completed} questionários de teste concluídos</p>}
    {state==='draft' && data.draftSettings && <><DraftSettings settings={data.draftSettings} busy={busy} save={body=>saveDraft('configure',body)}/><ScopeEditor request={individualAPI} base={base} org={org} cycle={data} save={body=>saveDraft('scope',body)} busy={busy}/></>}
    {state==='draft' && !data.expired && <>
      <button onClick={()=>{if(!data.test || window.confirm('Reiniciar o teste e encerrar o link anterior?'))run('test');}}>{data.test?'Reiniciar teste':'Iniciar teste do questionário'}</button>
      <button onClick={()=>run('open')}>Abrir coleta oficial</button>
      <form onSubmit={e=>{e.preventDefault();run('schedule',{time:new Date(new FormData(e.currentTarget).get('date')).toISOString()});}}>
        <label>Data e hora da abertura<input type="datetime-local" required name="date"/></label><button>Agendar abertura</button></form>
    </>}
    {state==='scheduled' && <button onClick={()=>run('cancel-schedule')}>Cancelar agendamento</button>}
    {state==='open' && !data.expired && <button onClick={()=>run('suspend')}>Suspender coleta</button>}
    {state==='suspended' && !data.expired && <button onClick={()=>run('resume')}>Retomar coleta</button>}
    {(state==='open' || state==='scheduled') && !data.expired && <>
      <button onClick={()=>run('rotate-invite')}>Substituir convite coletivo</button>
      {data.sectors?.length>0 && <form onSubmit={e=>{e.preventDefault();run('sector-invite',{sector:new FormData(e.currentTarget).get('sector')});}}>
        <label>Setor do convite<select name="sector">{data.sectors.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
        <button>Gerar convite setorial</button></form>}</>}
    {(collecting || state==='scheduled') && <button onClick={()=>run('revoke-invites')}>Revogar convites</button>}
    {state!=='closed' && <form onSubmit={e=>{e.preventDefault();run('extend',{time:new Date(new FormData(e.currentTarget).get('date')).toISOString()});}}>
      <label>Novo prazo da coleta<input name="date" type="datetime-local" required/></label><button>Prorrogar prazo</button></form>}
    {collecting && <button onClick={()=>run('close')}>Encerrar coleta</button>}
  </fieldset>
    {message && <p role="status">{message}</p>}
    {link && state!=='closed' && <section><h4>{link.kind}</h4><p><a href={link.url} target="_blank" rel="noreferrer">Abrir questionário em outra aba</a></p>
      <label>Link de participação<input readOnly value={link.url} onFocus={e=>e.target.select()}/></label>
      <QRCodeSVG value={link.url} size={164} marginSize={4} title={link.kind}/></section>}
  </details>;
}
