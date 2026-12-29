'use client';

import AssistedQuotes from './assisted-quotes';

import {allowJourneyNavigation} from './journey-activity-form';
import { useEffect, useState } from 'react';
import WorkspaceShell, {Entry} from './workspace-shell';
import { MemberPlans } from './execution-plan';
import { MemberJourneys } from './journey-panel';
import { EditionAdmin, EditionReviews } from './journey-editions';
import { HelpAdmin, HelpPanel } from './help-panel';
import ExecutiveDashboard from './executive-dashboard';
import ResultsDesk from './results-desk';
import ReportLogo from './report-logo';
import StructurePanel from './structure-panel';
import TransferPanel from './transfer-panel';
import NoticePanel from './notice-panel';
import PortabilityPanel from './portability-panel';
import AuditPanel from './audit-panel';
import DirectoryPanel from './directory-panel';
import PartnerPanel from './partner-panel';
import ModuleDesk, { CompanyModules, ModulePanels } from './module-menu';
import {ContractNotice,SignedDownloads} from './contract-access';
import CapacityPanel from './capacity-panel';
import ModelUsage from './model-usage';
import MethodPanel from './method-panel';
import LibraryPanel from './library-panel';
import ComparisonPanel from './comparison-panel';
import MonitoringPanel from './monitoring-panel';
import MethodBrand from './method-brand';
import SellerCatalog from './seller-catalog';
import CycleRequests from './cycle-requests';
import CyclePanel from './cycle-panel';
import { request } from './demo-request';

const profiles = [
  { name: 'Gestão da Horizonte', token:'rumo-demo-gestor-parceira', mode:'partner-admin' },
  { name: 'Consultor técnico Horizonte', token:'rumo-demo-consultor',mode:'consultant' },
  { name: 'Consultoria Horizonte', token: 'rumo-demo-parceira', mode: 'partner' },
  { name: 'Administração metodológica', token: 'rumo-demo-method', mode: 'method' },
  { name: 'Curadoria da biblioteca', token: 'rumo-demo-curator', mode: 'curator' },
  { name: 'Comercial Rumo', token:'rumo-demo-comercial', mode:'commercial' },
  { name: 'Suporte Rumo', token:'rumo-demo-suporte', mode:'support' },
  { name: 'Administração Rumo', token: 'rumo-demo-admin', mode: 'rumo' },
  { name: 'Administração Alfa', token: 'rumo-demo-alfa', mode: 'client' },
  { name: 'Assinatura técnica Alfa · demonstração', token: 'rumo-demo-signer-alfa', mode: 'reviewer' },
  { name: 'Revisão técnica Alfa', token: 'rumo-demo-review-alfa', mode: 'reviewer', monitoring: true },
  { name: 'RH de acompanhamento Alfa', token: 'rumo-demo-rh-alfa', mode: 'monitor' },
  { name: 'Carlos · Empresa Alfa', token: 'rumo-demo-carlos', mode: 'member' },
  { name: 'Joana · Empresa Alfa', token: 'rumo-demo-joana', mode: 'member' },
  { name: 'Administração Beta', token: 'rumo-demo-beta', mode: 'client' },
];

// Mounted over src/app/page.js only by isolated browser tests.
export default function AccessDemo() {
  const apiBaseURL=process.env.NEXT_PUBLIC_API_BASE_URL;
  const [profile, setProfile] = useState(profiles.find(p=>p.mode==='partner'));
  const [entered, setEntered] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const selector = <label>Perfil fictício
    <select disabled={!ready} value={profile.token} onChange={event => setProfile(profiles.find(item => item.token === event.target.value))}>
      {profiles.map(item => <option key={item.token} value={item.token}>{item.name}</option>)}
    </select>
  </label>;
  if (!entered) return <Entry area="Perfis de demonstração">
    <h1>Acesso da empresa</h1>
    <p>Escolha um perfil para explorar as áreas disponíveis. Use apenas dados fictícios.</p>
    <form onSubmit={e=>{e.preventDefault();setEntered(true);}}>
      {selector}
      <button type="submit" disabled={!ready}>Entrar na demonstração</button>
    </form>
  </Entry>;
  const admin = ['partner','partner-admin','consultant','rumo','commercial','support'].includes(profile.mode);
  const title = admin ? 'Empresas e carteira' : profile.mode === 'client' ? 'Painel executivo' : profile.name;
  return <WorkspaceShell key={profile.token} demo name={profile.name} title={title}
    description={profile.mode === 'client' ? 'Confira a situação do ciclo, as prioridades e a próxima atividade.' : null}
    context={selector}
    actions={<button type="button" onClick={()=>setEntered(false)}>Sair</button>}>
    <Workspace profile={profile} apiBaseURL={apiBaseURL}/>
  </WorkspaceShell>;
}

function Workspace({ profile, apiBaseURL }) {
  const [snapshot, setSnapshot] = useState(null);
  const [selectedCompany,setSelectedCompany] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);
  const managesPortfolio = profile.mode === 'rumo';
  const managesPeople = profile.mode === 'client';
  const commercial=profile.mode==='commercial';
  const directory=['rumo','commercial','support','method','reviewer','partner-admin','partner','consultant'].includes(profile.mode);

  useEffect(() => {
    const controller = new AbortController();
    loadWorkspace(apiBaseURL, profile, controller.signal).then(setSnapshot).catch((error) => {
      if (!controller.signal.aborted) setMessage(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [apiBaseURL, profile]);

  async function run(action, success = '') {
    setBusy(true);
    setMessage('');
    try {
      await action();
      setSnapshot(await loadWorkspace(apiBaseURL, profile));
      setMessage(success);
    } catch (error) {
      if ([401, 403, 404].includes(error.status)) setSnapshot(null);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function submit(path, success) {
    return (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      run(async () => {
        await request(apiBaseURL, profile, path, { method: 'POST', body: fields });
        form.reset();
      }, success);
    };
  }

  const { organizations, assignments, people, contract } = snapshot ?? {};
  const restricted=['signed_only','expired'].includes(contract?.access);
  const writable=!contract || ['active','warning'].includes(contract.access);
  const canSelectCompany=['partner','consultant','partner-admin'].includes(profile.mode);
  const clientID = canSelectCompany && organizations?.some(o=>o.id===selectedCompany) ? selectedCompany : organizations?.[0]?.id;

  const [selection,setSelection] = useState(null);
  const choice = selection && selection.org === clientID ? selection.id : '';
  function selectCycle(id) {
    if (!allowJourneyNavigation()) return false;
    if (location.hash.startsWith('#jornada/')) history.replaceState(null,'',location.pathname+location.search);
    setSelection({org:clientID,id});
    return id !== choice;
  }
  useEffect(() => {
    if (!clientID) return;
    function follow() {
      const [module,id] = location.hash.slice(1).split('/');
      if (module==='jornada' && id && allowJourneyNavigation()) setSelection({org:clientID,id});
    }
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  },[clientID]);
  const companyModules = !restricted && clientID && (canSelectCompany || managesPeople || ['monitor','member','reviewer'].includes(profile.mode));
  const content = (
    <>
      <button type="button" disabled={busy} onClick={() => run(async () => {})}>Atualizar acesso</button>
      <p role="status">{busy ? 'Consultando…' : message}</p>
      {snapshot && (
        <>
          {managesPeople && companyModules && <ModulePanels panels={{v8dashboard:label=><ExecutiveDashboard choice={choice} onSelect={selectCycle} label={label} base={apiBaseURL} profile={profile} org={clientID} writable={writable}/>}}/>}
          {(managesPortfolio || commercial || profile.mode==='partner-admin') && <AuditPanel base={apiBaseURL} profile={profile}/>}
          {(managesPortfolio || profile.mode==='partner-admin') && <TransferPanel base={apiBaseURL} profile={profile}/>}
          {(managesPortfolio || commercial || profile.mode==='partner-admin') && <SellerCatalog base={apiBaseURL} profile={profile}/>}
          {(managesPortfolio || commercial) && <><CycleRequests base={apiBaseURL} profile={profile}/><NoticePanel base={apiBaseURL} profile={profile} label="Avisos comerciais"/></>}
          {['partner-admin','consultant'].includes(profile.mode) && <NoticePanel base={apiBaseURL} profile={profile} label="Avisos da consultoria"/>}
          {profile.mode==='partner-admin' && <PartnerPanel base={apiBaseURL} profile={profile} onChange={()=>run(async()=>{})}/>}
          {managesPortfolio && <ModelUsage base={apiBaseURL} profile={profile}/>}
          {managesPortfolio && <MethodBrand base={apiBaseURL} profile={profile}/>}
          {managesPortfolio && <EditionAdmin base={apiBaseURL} profile={profile}/>}
          {managesPortfolio && <HelpAdmin base={apiBaseURL} profile={profile} organizations={organizations}/>}
          {managesPortfolio && <ModuleDesk base={apiBaseURL} profile={profile} organizations={organizations}/>}
          {managesPeople && !restricted && clientID && <AssistedQuotes base={apiBaseURL} profile={profile} org={clientID}/>}
          {managesPeople && <ContractNotice view={contract}/>}
          {contract?.access==='signed_only' && <SignedDownloads base={apiBaseURL} profile={profile} org={clientID}/>}
          {(managesPortfolio || commercial || (managesPeople && !restricted)) && <CapacityPanel base={apiBaseURL} profile={profile} organizations={organizations} assignments={assignments}/>}
          {(profile.mode==='method' || profile.monitoring) && <MethodPanel base={apiBaseURL} profile={profile}/>}
          {directory && <DirectoryPanel base={apiBaseURL} profile={profile} onSelect={canSelectCompany?setSelectedCompany:null}/>}
          {!directory && <><h3>Organizações disponíveis ({organizations.length})</h3>
          {organizations.length ? <ul>{organizations.map((item) => (
            <li key={item.id}>{item.name}</li>
          ))}</ul> : <p>Nenhuma organização disponível para este perfil.</p>}</>}
          {managesPortfolio && (
            <>
              <h3 data-area="empresa" data-label="Cadastrar organização">Cadastrar organização</h3>
              <form onSubmit={submit('/organizations', 'Organização cadastrada.')}>
                <label>Nome da organização <input name="name" required maxLength={200} /></label>
                <label>Tipo
                  <select name="kind"><option value="client">Cliente</option><option value="partner">Parceira</option></select>
                </label>
                <button disabled={busy}>Cadastrar organização</button>
              </form>
              <h3 data-area="empresa" data-label="Vínculos de carteira">Vínculos de carteira</h3>
              {assignments.length ? <ul>{assignments.map((item) => (
                <li key={item.id}>{item.partner} · {item.client}{' '}
                  <button type="button" disabled={busy} onClick={() => {
                    if (window.confirm(`Revogar o acesso de ${item.partner} a ${item.client}?`)) {
                      run(() => request(apiBaseURL, profile, `/portfolio/${item.id}/revoke`, { method: 'POST' }), 'Vínculo revogado.');
                    }
                  }}>Revogar</button>
                </li>
              ))}</ul> : <p>Nenhum vínculo ativo.</p>}
              <form onSubmit={submit('/portfolio', 'Vínculo cadastrado.')}>
                <OrganizationSelect organizations={organizations} kind="partner" label="Parceira" />
                <OrganizationSelect organizations={organizations} kind="client" label="Cliente" />
                <button disabled={busy}>Vincular à carteira</button>
              </form>
            </>
          )}
          {canSelectCompany && organizations.length>1 && <label>Empresa da carteira <select value={clientID} onChange={e=>setSelectedCompany(e.target.value)}>
            {organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
          {profile.mode === 'curator' && <LibraryPanel base={apiBaseURL} profile={profile}/>}
          {companyModules && <ModulePanels labels={{v7journey:profile.monitoring?'Pareceres sobre atualizações da Jornada':null,fiscal:'Exportar documentação e histórico',acessos:'Transferência da empresa'}} panels={{
              resultados: label => ['client','monitor','reviewer','consultant'].includes(profile.mode) && <ResultsDesk choice={choice} base={apiBaseURL} profile={profile} org={clientID} label={label}/>,
              empresa: () => managesPeople && <><StructurePanel base={apiBaseURL} profile={profile} org={clientID}/><ReportLogo base={apiBaseURL} profile={profile} org={clientID}/></>,
              acessos: () => managesPeople && <TransferPanel base={apiBaseURL} profile={profile} org={clientID}/>,
              notif: label => ['client','monitor','member'].includes(profile.mode) && <NoticePanel label={label} base={apiBaseURL} profile={profile} org={clientID}/>,
              fiscal: () => managesPeople && <PortabilityPanel base={apiBaseURL} profile={profile} org={clientID} canRestore={writable}/>,
              auditoria: label => managesPeople && <AuditPanel label={label} base={apiBaseURL} profile={profile} org={clientID}/>,
              v7help: label => <HelpPanel label={label} base={apiBaseURL} profile={profile} org={clientID}/>,
              ciclo: label => ['client','monitor','reviewer','consultant'].includes(profile.mode) && <CyclePanel choice={choice} onSelect={selectCycle} label={label} base={apiBaseURL} profile={profile} org={clientID}/>,
              v7journey: () => profile.monitoring ? <EditionReviews base={apiBaseURL} profile={profile} org={clientID}/> : profile.mode==='member' && <MemberJourneys choice={choice} onSelect={selectCycle} base={apiBaseURL} profile={profile} org={clientID}/>,
              plano: () => profile.mode==='member' && <MemberPlans base={apiBaseURL} profile={profile} org={clientID}/>,
              v7monitor: label => (managesPeople || profile.monitoring) && <MonitoringPanel label={label} base={apiBaseURL} profile={profile} org={clientID}/>,
              v8comparar: label => (managesPeople || profile.monitoring) && <ComparisonPanel label={label} base={apiBaseURL} profile={profile} org={clientID}/>,
              v8pulso: label => (managesPeople || profile.monitoring) && <details><summary>{label}</summary><p>Pesquisas curtas para acompanhar temas específicos e medidas de prevenção. A coleta está prevista para uma etapa futura.</p></details>,
              v8library: label => ['client','reviewer','partner','consultant','partner-admin'].includes(profile.mode) && <LibraryPanel label={label} base={apiBaseURL} profile={profile} org={clientID}/>
            }}/>}
          {managesPeople && clientID && !restricted && (
            <>
              <h3 data-area="acessos" data-label="Pessoas">Pessoas</h3>
              <ul>{people.map((item) => <li key={item.id}>{item.name}{item.email && ` · ${item.email}`}</li>)}</ul>
              {writable && <form onSubmit={submit(`/organizations/${clientID}/people`, 'Contato cadastrado.')}>
                <label>Nome do contato <input name="name" required maxLength={200} /></label>
                <label>E-mail <input name="email" type="email" maxLength={254} /></label>
                <button disabled={busy}>Cadastrar contato</button>
              </form>}
            </>
          )}
        </>
      )}
    </>
  );
  return companyModules ? <CompanyModules key={clientID} base={apiBaseURL} profile={profile} org={clientID}>{content}</CompanyModules> : content;
}

function OrganizationSelect({ organizations, kind, label }) {
  return (
    <label>{label}
      <select name={`${kind}Id`} required defaultValue="">
        <option value="" disabled>Selecione</option>
        {organizations.filter((item) => item.kind === kind).map((item) => (
          <option key={item.id} value={item.id}>{item.name}</option>
        ))}
      </select>
    </label>
  );
}

async function loadWorkspace(base, profile, signal) {
  const organizations = await request(base, profile, '/organizations', { signal });
  const assignments = ['rumo','commercial'].includes(profile.mode) ? await request(base, profile, '/portfolio', { signal }) : [];
  const contract = profile.mode==='client' && organizations.length ? await request(base,profile,`/organizations/${organizations[0].id}/contract-access`,{signal}) : null;
  const people = contract && !['signed_only','expired'].includes(contract.access)
    ? await request(base, profile, `/organizations/${organizations[0].id}/people`, { signal }) : [];
  return { organizations, assignments, people, contract };
}
