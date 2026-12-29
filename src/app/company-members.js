'use client';

import {useState} from 'react';
import {individualJSON,useRecord} from './individual-request';

const description={
  client_admin:'Gerencia cadastros, convites, acessos e ciclos desta empresa. Exige MFA.',
  client_monitor:'Acompanha os ciclos autorizados e consulta os materiais liberados para o RH.',
  journey_member:'Consulta a Jornada e edita conforme as permissões de cada atividade.',
  plan_member:'Consulta os projetos atribuídos e edita conforme os responsáveis e o modo de cada Plano.'
};

export default function CompanyMembers({base,org,roles}){
  const [open,setOpen]=useState(false);
  return <details data-area="acessos" onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>Usuários e permissões</summary>
    {open && <Members base={base} path={'/auth/organizations/'+org+'/members'} roles={roles}/>}
  </details>;
}

function searchKey(text){
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
}

function Members({base,path,roles}){
  const [revision,setRevision]=useState(0),[query,setQuery]=useState('');
  const [editing,setEditing]=useState(null),[notice,setNotice]=useState('');
  const {data,message}=useRecord(base,path,revision);
  if(!data)return <p role="status">{message || 'Consultando perfis…'}</p>;
  const term=searchKey(query.trim());
  const visible=data.items.filter(person=>searchKey(person.name+' '+(person.email || '')).includes(term));
  const current=data.items.find(p=>p.account===editing?.account);
  const stale=editing && current?.grants.join()!==editing.grants.join();
  return <>
    <p>Consulte ou configure o que cada pessoa pode visualizar e editar. A lista reúne quem tem pelo menos um dos quatro perfis gerenciados pela empresa.</p>
    <label>Buscar pessoa por nome ou e-mail<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar pessoa"/></label>
    {query && <button className="secondary" onClick={()=>setQuery('')}>Limpar busca</button>}
    <p role="status">{visible.length} de {data.items.length} {data.items.length===1?'pessoa':'pessoas'}. {notice}</p>
    {editing && (stale || !data.editable?<div role="alert">
      <p>Os acessos ou a situação do contrato mudaram. Confira a lista antes de editar.</p>
      <button onClick={()=>setEditing(null)}>Voltar à lista</button>
    </div>:<EditRoles key={editing.account} base={base} path={path} person={editing} roles={roles}
      onClose={text=>{setEditing(null);setNotice(text);setRevision(v=>v+1);}}/>)}
    {!visible.length && <p>Nenhuma pessoa encontrada.</p>}
    {!editing && visible.map(person=><article key={person.account}>
      <h4>{person.name}{person.self?' · Seu acesso':''}</h4>
      {person.email && <p style={{overflowWrap:'anywhere'}}>{person.email}</p>}
      <ul>{person.roles.map(code=><li key={code}>{roles[code]}</li>)}</ul>
      {person.self?<p>Outra pessoa administradora pode alterar seus perfis.</p>:data.editable &&
        <button className="secondary" aria-label={'Editar perfis de '+person.name} onClick={()=>{setNotice('');setEditing(person);}}>Editar perfis</button>}
    </article>)}
  </>;
}

function EditRoles({base,path,person,roles,onClose}){
  const [selected,setSelected]=useState(person.roles),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const changed=selected.length!==person.roles.length || selected.some(code=>!person.roles.includes(code));
  async function submit(event){
    event.preventDefault();
    const reason=new FormData(event.currentTarget).get('reason').trim();
    if(!reason){setError('Informe o motivo da alteração.');return;}
    const action=selected.length?'Atualizar os perfis de ':'Retirar todos os perfis desta lista de ';
    if(!window.confirm(action+person.name+' nesta empresa e encerrar as sessões atuais da pessoa?'))return;
    setBusy(true);setError('');
    try{
      await individualJSON(base,path,{method:'POST',body:{account:person.account,grants:person.grants,roles:selected,reason}});
      onClose(selected.length?'Perfis atualizados.':'Perfis da empresa revogados.');
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <form onSubmit={submit}><fieldset disabled={busy}>
    <legend>Perfis de {person.name}</legend>
    {Object.entries(roles).map(([code,label])=><label key={code}>
      <input type="checkbox" checked={selected.includes(code)} onChange={e=>setSelected(e.target.checked?
        [...selected,code]:selected.filter(role=>role!==code))}/> <strong>{label}</strong> · {description[code]}
    </label>)}
    <p>As alterações valem ao salvar e encerram as sessões da pessoa. Permissões técnicas e vínculos com outras empresas são preservados.</p>
    {person.roles.includes('client_monitor') && !selected.includes('client_monitor') &&
      <p>Ao retirar o acompanhamento, as autorizações do RH nos ciclos desta empresa também serão revogadas.</p>}
    <label>Motivo da alteração<textarea name="reason" required maxLength={1000}/></label>
    <button disabled={!changed}>{selected.length?'Salvar permissões':'Confirmar revogação'}</button>
    {selected.length>0 && <button className="secondary" type="button" onClick={()=>setSelected([])}>Retirar todos os perfis da lista</button>}
    <button className="secondary" type="button" onClick={()=>onClose('')}>Cancelar</button>
    {error && <p role="alert">{error}</p>}
  </fieldset></form>;
}
