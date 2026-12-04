'use client';

import AssistedQuotes from './assisted-quotes';

import { useEffect, useState } from 'react';
import {ChannelDesk} from './external-channel';
import {ContractEditor} from './contract-access';
import { request as demoRequest } from './demo-request';

const bases = { per_opening: 'Por abertura oficial', headcount: 'População ativa cadastrada' };
const conditions = { prepurchase: 'Compra prévia', upgrade: 'Ampliação do plano', authorized: 'Excedente autorizado em contrato' };

export default function CapacityPanel({ base, profile, organizations, assignments=[], request=demoRequest }) {
  const manage = ['rumo','commercial'].includes(profile.mode);
  const direct = organizations.filter(o => o.kind === 'client' && !assignments.some(a => a.clientId === o.id));
  const [selected, setSelected] = useState('');
  const org = manage ? selected : organizations[0]?.id;
  const [open, setOpen] = useState(false);
  const [counter, setCounter] = useState(0);
  const [view, setView] = useState(null);
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setView(null);
    setEdit(null);
    Promise.all([
      org ? request(base, profile, `/organizations/${org}/capacity`, options) : Promise.resolve([]),
      manage ? request(base, profile, '/commercial/plans', options) : Promise.resolve([]),
    ]).then(([contracts, catalog]) => {
      if (!controller.signal.aborted) { setView(contracts); setPlans(catalog); }
    }).catch(error => { if (!controller.signal.aborted) setStatus(error.message); });
    return () => controller.abort();
  }, [base, profile, org, open, counter, manage, request]);

  async function save(path, body, message) {
    setBusy(true);
    try {
      await request(base, profile, path, { method: 'POST', body });
      setCounter(n => n + 1);
      setStatus(message);
    } catch (error) { setStatus(error.message); }
    finally { setBusy(false); }
  }
  return <details onToggle={e => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open); }}>
    <summary>Contratos e capacidade</summary>
    {open && <>
      {manage && <>
        <form onSubmit={e => { e.preventDefault(); save('/commercial/plans', { label: e.currentTarget.elements.label.value }, 'Plano registrado.'); }}>
          <label>Novo plano <input name="label" required maxLength={150}/></label>
          <button disabled={busy}>Cadastrar plano</button>
        </form>
        <label>Cliente direta <select value={selected} onChange={e => {setSelected(e.target.value); setView(null); setStatus('');}}>
          <option value="">Escolha a empresa</option>
          {direct.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select></label>
      </>}
      {org && view && <>
        {manage && !profile.individual && <AssistedQuotes base={base} profile={profile} org={org}/>}
        <ChannelDesk request={request} key={org} base={base} profile={profile} org={org}/>
        {view.length === 0 && <p>Nenhum contrato de capacidade cadastrado.</p>}
        {view.map(c => <article key={c.id}>
          <h4>{c.reference} · {c.terms[0].label}</h4>
          <p>{bases[c.basis]} · {c.used} de {c.terms[0].limit} elegíveis · {conditions[c.terms[0].overage]}</p>
          <p>Vigência de {c.terms[0].starts} a {c.terms[0].ends}.</p>
          {!!c.alerts.length && <ul>{c.alerts.map(a => <li key={a.threshold+'-'+a.limit}>Alerta de {a.threshold}% · {a.used} elegíveis para o limite de {a.limit}</li>)}</ul>}
          <details><summary>Histórico das condições</summary><ol>{c.terms.map(t => <li key={t.revision}>Versão {t.revision} · {t.label} · {t.starts} a {t.ends} · {t.limit} elegíveis · {conditions[t.overage]} · {t.reason}</li>)}</ol></details>
          {manage && <ContractEditor request={request} base={base} profile={profile} org={org} contract={c.id}/>}
          {manage && <button type="button" onClick={() => setEdit(c)}>Alterar condições</button>}
        </article>)}
        {manage && <><button type="button" onClick={() => setEdit({id:crypto.randomUUID()})}>Novo contrato</button>
          {edit && <ContractForm key={edit.id} contract={edit} plans={plans} busy={busy} cancel={() => setEdit(null)}
            onSave={body => save(`/organizations/${org}/capacity`,body,'Condições contratuais registradas.')}/>}</>}
      </>}
      <p role="status">{status}</p>
    </>}
  </details>;
}

function ContractForm({ contract, plans, onSave, busy, cancel }) {
  const term = contract.terms?.[0];
  const [basis, setBasis] = useState(contract.basis || 'per_opening');
  function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    onSave({ ...form, id: contract.id, basis, revision: term?.revision || 0, limit: Number(form.limit),
      registered: basis === 'headcount' ? Number(form.registered) : 0 });
  }
  return <form onSubmit={submit}>
    <label>Referência do contrato <input name="reference" defaultValue={contract.reference} readOnly={!!term} maxLength={150} required/></label>
    <label>Plano contratado <select name="plan" defaultValue={term?.plan || ''} required>
      <option value="">Selecione</option>{plans.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
    </select></label>
    <label>Unidade de consumo <select value={basis} disabled={!!term} onChange={e => setBasis(e.target.value)}>
      {Object.entries(bases).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
    </select></label>
    <label>Início da vigência <input name="starts" type="date" defaultValue={term?.starts} required/></label>
    <label>Fim da vigência <input name="ends" type="date" defaultValue={term?.ends} required/></label>
    <label>Limite de elegíveis <input name="limit" type="number" min="1" defaultValue={term?.limit} required/></label>
    {basis === 'headcount' && <label>População ativa cadastrada <input name="registered" type="number" min="0" defaultValue={term?.registered} required/></label>}
    <label>Tratamento de excedente <select name="overage" defaultValue={term?.overage || 'prepurchase'}>
      {Object.entries(conditions).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
    </select></label>
    <label>Motivo ou referência do aditivo <input name="reason" required maxLength={1000}/></label>
    <button disabled={busy}>Salvar condições</button><button type="button" onClick={cancel}>Cancelar</button>
  </form>;
}
