'use client';

import {useState} from 'react';

export default function AssignmentForm({task,members,mode,revision,assignments,save}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e){
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    setBusy(true);setError('');
    try{await save({mode:data.get('mode'),activity:task.id,revision,accounts:data.getAll('account')});}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <form onSubmit={submit}>{error && <p role="alert">{error}</p>}
      <label>Quem pode editar esta Jornada<select name="mode" defaultValue={mode}>
        <option value="admin">Somente administradores</option><option value="assigned">Administradores e designados por atividade</option>
        <option value="all">Todos com acesso à Jornada da empresa</option>
      </select></label>
      <fieldset><legend>Pessoas designadas para {task.name}</legend>
        {members.map((p) => <label key={p.id}><input type="checkbox" name="account" value={p.id}
          defaultChecked={assignments.some((a) => a.activity === task.id && a.account === p.id)} />{p.name}</label>)}
      </fieldset>
      <button disabled={busy}>Salvar permissões e designações</button>
  </form>;
}
