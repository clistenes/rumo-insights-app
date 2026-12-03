'use client';

import {useEffect,useState} from 'react';

export const statuses = { pending: 'Pendente', underway: 'Em andamento', completed: 'Realizada', inapplicable: 'Não se aplica' };
const empty = { revision: 0, status: 'pending', responsible: '', due: '', started: '', finished: '', note: '' };
export function allowJourneyNavigation(){
  return !document.querySelector('[data-journey-dirty="true"]') || window.confirm('Sair da atividade com alterações sem guardar?');
}
export default function ActivityForm({ task, current, cache, save, reload, privateDraft }) {
  const [fields, setFields] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision,setRevision]=useState(0),[dirty,setDirty]=useState(false);
  useEffect(()=>{
    if(!privateDraft || !dirty)return;
    function warn(e){e.preventDefault();e.returnValue='';}
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[privateDraft,dirty]);
  const initial = () => Object.fromEntries(Object.keys(empty).map((k) => [k, current?.[k] ?? empty[k]]));
  async function edit() {
    let draft;
    if(privateDraft){
      setBusy(true);
      try{
        const record=await privateDraft();
        setRevision(record.revision);draft=record.fields;
      }catch(e){setMessage(e.message);return;}finally{setBusy(false);}
    }
    try { if (cache) draft = JSON.parse(sessionStorage.getItem(cache)); } catch { /* Storage optional. */ }
    if (draft && draft.revision !== (current?.revision || 0)) {
      setMessage('Há uma edição mais recente. Confira o histórico e reaplique as alterações do rascunho.');
      setFields({ ...draft, revision: current?.revision || 0 });
    } else { setFields(draft || initial()); setMessage(''); }
  }
  function update(name, value) {
    const next = { ...fields, [name]: value };
    if (name === 'status' && value !== 'completed') next.finished = '';
    setFields(next);setDirty(true);
    try { if (cache) sessionStorage.setItem(cache, JSON.stringify(next)); } catch { /* In-memory draft remains available. */ }
  }
  function clear() {
    try { if (cache) sessionStorage.removeItem(cache); } catch { /* No stored draft. */ }
    setFields(null);setDirty(false);
  }
  async function keep(){
    setBusy(true);
    try{
      await privateDraft({action:'save',revision,fields:{...fields,activity:task.id}});
      clear();setMessage('Rascunho privado guardado.');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function discard(){
    if(!window.confirm('Descartar as alterações desta atividade?'))return;
    setBusy(true);
    try{
      if(privateDraft)await privateDraft({action:'discard',revision});
      clear();setMessage('');
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <div>
    {message && <p role="status">{message}</p>}
    {!fields ? <button type="button" disabled={busy} onClick={edit}>{cache || privateDraft ? 'Editar andamento ou retomar rascunho' : 'Editar andamento'}</button> :
      <form data-journey-dirty={Boolean(dirty && privateDraft)} onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        try { await save({ ...fields, activity: task.id },revision); clear(); setMessage('Andamento salvo.'); }
        catch (err) { setMessage(err.message); if ([403,404,409].includes(err.status)) reload(); }
        finally { setBusy(false); }
      }}>
        <label>Situação<select value={fields.status} onChange={(e) => update('status',e.target.value)}>
          {Object.entries(statuses).map(([code,name]) => <option key={code} value={code}>{name}</option>)}
        </select></label>
        <label>Responsável ou contato institucional<input value={fields.responsible} maxLength={200} onChange={(e) => update('responsible',e.target.value)} /></label>
        {[['due','Prazo'],['started','Início efetivo'],['finished','Conclusão efetiva']].map(([k,label]) => <label key={k}>{label}
          <input type="date" value={fields[k]} required={fields.status === 'completed' && k !== 'due'}
            disabled={k === 'finished' && fields.status !== 'completed'} onChange={(e) => update(k,e.target.value)} />
        </label>)}
        <label>Observações e justificativa<textarea value={fields.note} maxLength={2000}
          required={fields.status === 'inapplicable' || (current?.status === 'completed' && fields.status !== 'completed')}
          onChange={(e) => update('note',e.target.value)} /></label>
        <button disabled={busy}>Salvar andamento</button>
        {privateDraft && <button type="button" disabled={busy} onClick={keep}>Guardar rascunho e fechar</button>}
        <button type="button" disabled={busy} onClick={discard}>Descartar alterações</button>
        {privateDraft && <button type="button" disabled={busy} onClick={()=>{
          if(!dirty || window.confirm('Substituir os campos pela versão guardada?')){setDirty(false);edit();}
        }}>Consultar versão guardada</button>}
      </form>}
  </div>;
}
