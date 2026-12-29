'use client';

import {useEffect,useRef,useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {DraftSettings} from './cycle-settings';
import {ScopeEditor} from './structure-panel';
import MonitorAccess from './monitor-access';
import RehearsalResults from './rehearsal-results';
import {individualAPI,individualJSON,useRecord} from './individual-request';

const prompts={
  open:'Abrir a coleta oficial? A abertura consome a capacidade do contrato, invalida o convite de teste e apaga as respostas e a apuração do teste.',
  schedule:'Agendar a abertura oficial para a data informada? Quando a coleta abrir, o convite de teste será encerrado e as respostas e a apuração do teste serão apagadas.',
  suspend:'Suspender a coleta? Novos envios serão interrompidos temporariamente. As respostas recebidas serão preservadas.',
  resume:'Retomar a coleta e voltar a aceitar envios pelos convites vigentes?',
  extend:'Prorrogar o prazo desta coleta e dos convites ativos para a data informada?',
  close:'Encerrar esta coleta e iniciar a apuração? A partir de agora, nenhum novo envio será aceito.',
  'revoke-invites':'Revogar todos os convites deste ciclo?', 'rotate-invite':'Substituir o convite coletivo deste ciclo? O link e o QR anteriores deixarão de funcionar.',
  'sector-invite':'Gerar um convite para o setor e substituir o anterior?', 'cancel-schedule':'Cancelar a abertura agendada e revogar seus convites?'};
const links=['test','open','schedule','rotate-invite','sector-invite'];
const states={draft:'Em preparação',scheduled:'Agendada',open:'Aberta',suspended:'Suspensa',closed:'Encerrada'};
function inviteKey(){
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
// Store only the browser half of a recovery request. The response URL never goes
// into web storage. Recovery requires the same authenticated issuer and account.
const storagePrefix='rumo-invite-recovery/';
export function clearInvitationRecovery(){
  try {for(const key of Object.keys(sessionStorage))if(key.startsWith(storagePrefix))sessionStorage.removeItem(key);}
  catch { /* Private storage may be unavailable. */ }
}
function remember(path,record){
  try{
    if(record)sessionStorage.setItem(storagePrefix+path,JSON.stringify(record));
    else sessionStorage.removeItem(storagePrefix+path);
    return true;
  }catch{return false;}
}
function invitation(token,kind){
  return {url:new URL('/coleta/#convite='+token,window.location.origin).href,kind};
}

export default function IndividualCollection({base,path,refresh,org}){
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[link,setLink]=useState(null);
  const {data}=useRecord(base,path,version);
  const pending=useRef(null);
  useEffect(()=>{
    if(!data || busy)return;
    if(data.status==='closed'){remember(path,null);setLink(null);return;}
    let record;
    try{record=JSON.parse(sessionStorage.getItem(storagePrefix+path));}catch{return;}
    if(!record)return;
    if(!record.id || !record.inviteKey || record.until<Date.now()){remember(path,null);return;}
    const controller=new AbortController();
    individualJSON(base,path,{method:'POST',signal:controller.signal,
      body:{action:'recover-invite',id:record.id,inviteKey:record.inviteKey}})
      .then(result=>{
        if(controller.signal.aborted)return;
        if(!result.token)remember(path,null);
        setLink(result.token?invitation(result.token,record.kind):null);
      }).catch(err=>{
        if(controller.signal.aborted)return;
        if(err.status===404||err.status===401)remember(path,null);
        setLink(null);
      });
    return ()=>controller.abort();
  },[base,path,data,busy]);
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
      const {body}=pending.current;
      const result=await individualJSON(base,path,{method:'POST',body});
      pending.current=null;
      let saved=true;
      if(result.token){
        const sector=data.sectors?.find(s=>s.id===fields.sector);
        const kind=action==='test'?'Convite de teste':action==='sector-invite'?'Convite do setor · '+sector?.name:'Convite coletivo';
        setLink(invitation(result.token,kind));
        saved=remember(path,{id:body.id,inviteKey:body.inviteKey,kind,until:Date.now()+8*3600000});
      }else if(['close','revoke-invites','cancel-schedule'].includes(action) || links.includes(action)){
        remember(path,null);setLink(null);
      }
      setMessage(saved?'Operação registrada.':'Convite emitido. Copie o link agora, pois o navegador bloqueou a recuperação nesta aba.');refresh();
    }catch(e){setMessage(e.message);}finally{setBusy(false);setVersion(v=>v+1);}
  }
  async function saveDraft(endpoint,body){
    setBusy(true);
    try{
      await individualJSON(base,path.replace(/commands$/,endpoint),{method:'POST',body});
      setMessage(endpoint==='scope'?'Abrangência atualizada.':'Configuração do questionário atualizada.');refresh();return true;
    }catch(e){setMessage(e.message);return false;}finally{setBusy(false);setVersion(v=>v+1);}
  }
  async function closeTest(){
    if(!window.confirm('Encerrar o teste e calcular os resultados? O link de teste deixará de aceitar respostas. A coleta oficial continuará separada.'))return;
    setBusy(true);setMessage('');
    try{
      await individualJSON(base,testPath+'/close',{method:'POST',body:{confirmed:true}});
      if(link?.kind==='Convite de teste'){remember(path,null);setLink(null);}
      setMessage('Teste encerrado. Consulte a apuração antes de reiniciar o teste ou abrir a coleta oficial.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);setVersion(v=>v+1);}
  }
  if(!data)return null;
  const testPath=data.test && path.replace(/commands$/,'tests/'+data.test.id);
  const state=data.status, collecting=state==='open' || state==='suspended';
  return <details data-area="ciclo"><summary>Gerenciar coleta</summary><fieldset disabled={busy}>
    <legend>{data.expired && collecting?'Prazo vencido':states[state]}</legend>
    <p>Prazo · {new Date(data.deadline).toLocaleString('pt-BR')}</p>
    {data.scheduled && state==='scheduled' && <p>Abertura prevista · {new Date(data.scheduled).toLocaleString('pt-BR')}</p>}
    {data.test?.status==='open' && <>
      <p>Teste aberto · {data.test.completed} questionários de teste concluídos</p>
      <button type="button" onClick={closeTest}>Encerrar e apurar teste</button>
    </>}
    {data.test?.status==='closed' && <RehearsalResults key={data.test.id} base={base} path={testPath}/>}
    {state==='draft' && data.draftSettings && <><DraftSettings settings={data.draftSettings} busy={busy} save={body=>saveDraft('configure',body)}/><ScopeEditor request={individualAPI} base={base} org={org} cycle={data} save={body=>saveDraft('scope',body)} busy={busy}/></>}
    {state==='draft' && !data.expired && <>
      <button onClick={()=>{if(!data.test || window.confirm('Reiniciar o teste? O link anterior será encerrado e as respostas e os resultados do teste serão apagados.'))run('test');}}>{data.test?'Reiniciar teste':'Iniciar teste do questionário'}</button>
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
    {!link && (collecting || state==='scheduled' || data.test?.status==='open') && <p>O último convite emitido nesta aba pode ser recuperado durante a sessão enquanto estiver válido. Se você já distribuiu um link, use a cópia enviada. Substituir o convite invalida a versão anterior.</p>}
    {link && state!=='closed' && !data.expired && <section><h4>{link.kind}</h4><p><a href={link.url} target="_blank" rel="noreferrer">Abrir questionário em outra aba</a></p>
      <label>Link de participação<input readOnly value={link.url} onFocus={e=>e.target.select()}/></label>
      <button type="button" className="secondary" onClick={async()=>{
        try{await navigator.clipboard.writeText(link.url);setMessage('Link copiado. Compartilhe somente com o grupo da coleta.');}
        catch{setMessage('Selecione o campo Link de participação e use a opção Copiar do navegador.');}
      }}>Copiar link do convite</button>
      <p>Guarde o link antes de sair ou de emitir outro convite. Nesta aba, você pode reabrir o último convite vigente durante a sessão.</p>
      <QRCodeSVG value={link.url} size={164} marginSize={4} title={link.kind}/></section>}
    {collecting && <MonitorAccess base={base} org={org} cycle={path.split('/').at(-2)}/>}
  </details>;
}
