'use client';

import { useEffect, useState } from 'react';
import { request as demoRequest } from './demo-request';
import styles from './assessment-panel.module.css';
import { useModule } from './module-menu';
import {ChannelLink} from './external-channel';
import ListeningPanel from './listening-panel';

const reports = { D20: 'Assédio sexual', D21: 'Ameaças de violência', D22: 'Violência física', D23: 'Assédio moral' };
const products = { survey_results: 'Resultados do questionário', risk_matrix: 'Matriz e inventário' };
const levels = ['Baixo', 'Moderado', 'Alto', 'Crítico'];

export function Assessment({base,profile,path,page,request=demoRequest}) {
  const [filter,setFilter]=useState('');
  const matrix=page==='matrix';
  const module=useModule("escuta");
  const listening=profile.listening || module?.label;
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [preliminary, setPreliminary] = useState([]);
  const writable = profile.canWrite !== false;
  const technical = profile.mode === 'reviewer';
  useEffect(() => {
    if (!technical && (profile.mode!=='consultant' || profile.individual && !profile.partnerEdit)) {setPreliminary([]);return;}
    const controller = new AbortController();
    request(base, profile, path.replace(/\/assessment$/, '/preliminary'), { signal: controller.signal })
      .then((rows) => { if (!controller.signal.aborted) setPreliminary(rows); })
      .catch((error) => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, [base, profile, path, technical, request]);
  useEffect(() => {
    const controller = new AbortController();
    let latest = 0;
    async function refresh() {
      const sequence = ++latest;
      try {
        const response = await request(base, profile, path, { signal: controller.signal });
        if (!controller.signal.aborted && sequence === latest) setData(response);
      } catch (err) {
        if (!controller.signal.aborted && sequence === latest) {
          setData(null);
          setMessage(err.message);
        }
      }
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [base, profile, path, revision, request]);

  async function save(route, body) {
    setBusy(true); setMessage('');
    try {
      await request(base, profile, path + route, { method: 'POST', body });
      setMessage(route === '/reprocess' ? 'O novo cálculo confere com a apuração gravada.' : 'Alteração registrada.');
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); setRevision((v) => v + 1); }
  }

  async function download(route, name) {
    try {
      const blob = await request(base, profile, path + route, { binary: true });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = name; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setMessage(err.message); setRevision((v) => v + 1); }
  }

  const scopes=data?.scopes || [];
  const displayed=scopes.filter(s=>!filter || s.id===filter);
  return <div className={styles.panel}>
    <p role="status">{message || (!data ? 'Consultando apuração…' : '')}</p>
    {data?.notice && <p><strong>{data.notice}</strong></p>}
    {data && !data.version && !data.notice && <p>Base quantitativa protegida por confidencialidade.</p>}
    {data?.version && <>
      <p>Método {data.version}</p>
      {!matrix && listening && profile.mode!=='consultant' && <ListeningPanel label={listening} request={request} base={base} profile={profile} path={path} scopes={data.scopes || []} />}
      {technical && writable && <button type="button" disabled={busy} onClick={() => save('/reprocess')}>Conferir reprocessamento</button>}
      {Object.entries(products).filter(([kind])=>kind===(matrix?'risk_matrix':'survey_results')).map(([kind, label]) => <p key={kind}>{label} · {data.release[kind] ? 'Liberado' : 'Aguardando liberação técnica'}{' '}
        {technical && writable && <button type="button" disabled={busy} onClick={() => save('/release', { kind, release: !data.release[kind] })}>
          {data.release[kind] ? 'Retirar liberação' : 'Liberar'} · {label}</button>}
      </p>)}
      {data.participation && <p>Empresa toda · {data.participation.completed} concluídos · {data.participation.excluded} excluídos da pontuação · {data.participation.valid} válidos.
        {data.participation.completed * 2 < data.participation.eligible && ' Adesão inferior a 50%. Interprete os resultados com cautela.'}</p>}
      {!matrix && data.actions?.length > 0 && <section><h5>Plano de ação obrigatório</h5><ChannelLink channel={data.supportChannel}/>
        {data.actions.map((action) => <div key={action.id} className={styles.card}>
          <strong>{reports[action.type]} · {action.scope}</strong>
          <p>Prioridade {action.priority} · Prazo {new Date(action.due).toLocaleDateString('pt-BR')} · {action.completed ? 'Concluída' : 'Pendente'}</p>
          {action.protection && <p>{action.protection}</p>}
          {action.origins && <ul>{Object.entries(action.origins).map(([origin, count]) => <li key={origin}>{origin} · {count}</li>)}</ul>}
          {action.responsible && <p>Responsável: {action.responsible}. Medida: {action.measure}</p>}
          {profile.mode!=='consultant' && action.completed && <button onClick={() => download(`/actions/${action.id}/evidence`, action.evidence)}>Baixar evidência</button>}
          {writable && (profile.mode==='client' || profile.client) && !action.completed && <ActionForm key={action.revision} action={action} alternatives={data.alternatives} busy={busy} save={save} />}
        </div>)}
      </section>}
      {scopes.length>0 && <div><p>Os setores só aparecem quando há pelo menos cinco respostas válidas no grupo e outras cinco fora dele.</p>
        <label>Filtrar recorte <select value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Todos os recortes divulgáveis</option>{scopes.filter(s=>s.id).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <button type="button" onClick={()=>setFilter('')}>Limpar filtros</button></div>}
      {matrix && data.matrixLegend && <MatrixLegend rows={data.matrixLegend} scopes={displayed}/>}
      {displayed.map((scope) => <details key={scope.id || 'company'} data-inventory-scope={scope.id || "company"}>
        <summary>{scope.name} · {scope.base} respostas válidas</summary>
        {!matrix && scope.reports?.map((r) => <div key={r.type}><strong>{reports[r.type]} · sob apuração</strong>
          {r.protection && <p>{r.protection}</p>}{r.origins && <ul>{Object.entries(r.origins).map(([label, n]) => <li key={label}>{label} · {n}</li>)}</ul>}
        </div>)}
        {!matrix && scope.indicators?.length > 0 && <Indicators rows={scope.indicators} scope={scope.name}/>}
        {matrix && scope.risks?.length > 0 && <section><h5>Matriz e inventário</h5>
          <p>P é a probabilidade, S é a severidade. P igual a zero indica prevalência desfavorável zero na base válida.</p>
          {scope.risks.map((risk) => {
            const reviews = (data.reviews ?? []).filter((r) => r.sector === (scope.id || '') && r.hazard === risk.name);
            return <details key={risk.name} data-inventory-risk={risk.name}><summary>{risk.name} · {reviews[0]?.level || risk.level}{risk.underReview && ' · Sob apuração'}</summary>
              <p>Cálculo original: {risk.level} · P {risk.probability} × S {risk.severity} · prevalência {risk.prevalence}%</p>
              {reviews.map((r) => <p key={r.revision}>Revisão {r.revision} · {r.author} · {new Date(r.at).toLocaleString('pt-BR')} · {r.level}
                <br />{r.source} · {r.justification}<br />Evidência: {r.evidence}</p>)}
              <Inventory preliminary={preliminary} scope={scope} risk={risk} entries={(data.inventory || []).filter((e) => e.sector === (scope.id || '') && e.hazard === risk.name)}
                technical={writable && (technical || data.partnerEditor)} busy={busy} save={save} />
              {writable && technical && <ReviewForm key={reviews[0]?.revision || 0} scope={scope} risk={risk} last={reviews[0]} busy={busy} save={save} />}
            </details>;
          })}
        </section>}
      </details>)}
      {['executivo', 'tecnico'].map((type) => <button type="button" key={type} onClick={() => download(`/export/${type}`, `extrato-${type}.html`)}>
        Baixar extrato {type === 'tecnico' ? 'técnico' : 'executivo'}
      </button>)}
    </>}
  </div>;
}

export function MatrixLegend({rows,scopes,readOnly=false}){
  function go(e,scope,name){
    const panel=e.currentTarget.closest('.'+styles.panel);
    const group=[...panel.querySelectorAll('[data-inventory-scope]')].find(el=>el.dataset.inventoryScope===(scope.id || 'company'));
    const target=[...group.querySelectorAll('[data-inventory-risk]')].find(el=>el.dataset.inventoryRisk===name);
    if(!target)return;
    group.open=true;
    target.open=true;
    target.querySelector('summary').focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  const entries=scopes.flatMap(scope=>(scope.risks || []).map(risk=>({scope,risk})));
  const link=({scope,risk})=>readOnly?<div key={[scope.id,risk.name].join('/')}>{risk.name} · {scope.name}</div>:
    <button type="button" className={styles.hazard} key={[scope.id,risk.name].join('/')}
    onClick={e=>go(e,scope,risk.name)} title="Ver registro no Inventário">
    {risk.name} · {scope.name}<small>Ver registro no Inventário</small>
  </button>;
  return <div className={styles.legend}><table><caption>Matriz {rows.length} × {rows.length} · probabilidade nas linhas e severidade nas colunas</caption>
    <thead><tr><th>P / S</th>{rows[0].map((_,i)=><th key={i} scope="col">{i+1}</th>)}</tr></thead><tbody>
    {rows.map((row,p)=><tr key={p}><th scope="row">{p+1}</th>{row.map((level,s)=><td data-level={level} key={s}><b>{level}</b>
        {entries.filter(({risk})=>risk.probability===p+1 && risk.severity===s+1).map(link)}</td>)}</tr>)}</tbody>
    </table>
    {!readOnly && <p>A posição mostra o cálculo original. Consulte o registro no Inventário para ver a classificação revisada e as evidências.</p>}
    {entries.some(({risk})=>risk.probability===0) && <details>
      <summary>Prevalência desfavorável zero · P = 0</summary>
      {entries.filter(({risk})=>risk.probability===0).map(link)}
    </details>}
  </div>;
}
export function Indicators({ rows,scope }) {
  const dimensions = rows.filter((r) => r.id.startsWith('V'));
  const exposures = rows.filter((r) => r.direction === 'exposicao');
  function row(r) {
    return <li key={r.id} className={styles.indicator}>
      <div><b>{r.name}</b><small>{scope && scope+' · '}{r.base} respostas válidas · {r.class}</small>
        {r.direction!=='exposicao' && <small>{r.direction==='risco'?'Fator de risco':'Fator de proteção'}</small>}</div>
      <div className={styles.track} aria-hidden="true"><span style={{width:r.unfavorablePercent+'%'}}/></div>
      <div><strong>{r.unfavorablePercent.toLocaleString('pt-BR')}% desfavorável</strong>
        {r.mean != null && <small>Escore {r.mean}/100 · soma média {r.meanSum}</small>}
      </div>
    </li>;
  }
  return <section className={styles.indicators}><h5>Resultados do questionário</h5>
    <p>Consulte as respostas agregadas por dimensão. As barras mostram o percentual de respostas na faixa desfavorável.</p>
    <p><b>Fator de risco.</b> Quanto maior a pontuação, menos favorável é o resultado.<br/>
      <b>Fator de proteção.</b> Quanto maior a pontuação, mais favorável é o resultado.</p>
    {[...new Set(dimensions.map((r) => r.domain))].map((domain) => <div key={domain}><strong>{domain}</strong>
      <ul>{dimensions.filter((r) => r.domain === domain).map(row)}</ul></div>)}
    {exposures.length > 0 && <div><strong>Comportamentos ofensivos</strong><ul>{exposures.map(row)}</ul></div>}
    <details><summary>Subdimensões</summary><ul>{rows.filter((r) => r.id.startsWith('D') && r.direction!=='exposicao').map(row)}</ul></details>
  </section>;
}

function ReviewForm({ scope, risk, last, busy, save }) {
  return <form onSubmit={(event) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    save('/reviews', { ...fields, hazard: risk.name, sector: scope.id || '', revision: last?.revision || 0 });
  }}>
    <label>Nível revisado<select name="level" defaultValue={last?.level || risk.level}>{levels.map((v) => <option key={v}>{v}</option>)}</select></label>
    <label>Fonte<select name="source">{['Observação direta', 'Entrevista', 'Análise documental', 'Outra fonte técnica'].map((v) => <option key={v}>{v}</option>)}</select></label>
    <label>Justificativa<textarea name="justification" required maxLength={2000} /></label>
    <label>Referência da evidência<input name="evidence" required maxLength={2000} /></label>
    <button disabled={busy}>Registrar revisão técnica</button>
  </form>;
}

function ActionForm({ action, alternatives, busy, save }) {
  const [error, setError] = useState('');
  return <form onSubmit={async (event) => {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const file = form.get('file');
    const complete = event.nativeEvent.submitter?.value === 'complete';
    const body = { responsible: form.get('responsible'), measure: form.get('measure'), complete, revision: action.revision };
    if (complete) {
      if (!file?.size || file.size > 4 * 1024 * 1024) { setError('Anexe uma evidência de até 4 MiB para concluir.'); return; }
      try {
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        body.evidence = { name: file.name, data: base64 };
      } catch { setError('Não foi possível ler a evidência.'); return; }
    }
    save(`/actions/${action.id}`, body);
  }}>
    <label>Responsável<input name="responsible" required maxLength={200} defaultValue={action.responsible} /></label>
    <label>Medida adotada (selecione ou escreva outra)<input name="measure" list={`measures-${action.id}`} required maxLength={2000} defaultValue={action.measure} /></label>
    <datalist id={`measures-${action.id}`}>{alternatives.map((a) => <option key={a} value={a} />)}</datalist>
    <label>Evidência de conclusão<input name="file" type="file" /></label>
    <button disabled={busy} value="save">Salvar medida</button><button disabled={busy} value="complete">Concluir com evidência</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}

const inventoryFields = {
  source: 'Fonte do perigo', circumstances: 'Circunstâncias de exposição', activities: 'Atividades',
  groups: 'Grupos expostos', harm: 'Agravos potenciais', controls: 'Controles existentes', evidence: 'Referência de evidência',
};

function Inventory({ preliminary, scope, risk, entries, technical, busy, save }) {
  const current = entries[0];
  return <details><summary>Caracterização no inventário</summary>
    {entries.length === 0 && <p>Caracterização pendente.</p>}
    {entries.map((item) => <section key={item.revision}>
      <h5>Revisão {item.revision} · {item.author}</h5>
      <p>{new Date(item.at).toLocaleString('pt-BR')}</p>
      {item.preliminaryLocation && <p>Levantamento preliminar · {item.preliminaryLocation}</p>}
      <dl>{Object.entries(inventoryFields).map(([name, label]) => <div key={name}>
        <dt>{label}</dt><dd>{item.fields[name]}</dd>
      </div>)}</dl>
    </section>)}
    {technical && <form key={current?.revision || 0} onSubmit={(event) => {
      event.preventDefault();
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const observation = fields.preliminary;
      delete fields.preliminary;
      save('/inventory', { sector: scope.id || '', hazard: risk.name, revision: current?.revision || 0,
        preliminary: observation || null, fields });
    }}>
      <p>Registre a exposição coletiva. Ao salvar, a matriz e o inventário aguardam nova liberação.</p>
      <label>Registro do levantamento preliminar<select name="preliminary" defaultValue={current?.preliminary || ''}>
        <option value="">Sem vínculo</option>
        {current?.preliminary && !preliminary.some((r) => r.id === current.preliminary) && <option value={current.preliminary}>{current.preliminaryLocation}</option>}
        {preliminary.map((r) => <option key={r.id} value={r.id}>{r.location} · {r.observation}</option>)}
      </select></label>
      {Object.entries(inventoryFields).map(([name, label]) => <label key={name}>{label}
        <textarea required maxLength={2000} name={name} defaultValue={current?.fields[name]} />
      </label>)}
      <button disabled={busy}>Salvar caracterização</button>
    </form>}
  </details>;
}
