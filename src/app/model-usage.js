'use client';

import {useEffect, useRef, useState} from 'react';
import {request} from './demo-request';

const functions = {
  'listening.theme_suggested':'Sugestão de tema',
  'listening.draft_requested':'Análise para síntese',
  'method.source_analyzed':'Importação de instrumento',
};
const money = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL', maximumFractionDigits:6});
const percent = new Intl.NumberFormat('pt-BR', {style:'percent', maximumFractionDigits:2});

export default function ModelUsage({base, profile}) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Uso e simulação de custos da IA local</summary>
    {open && <UsagePeriod base={base} profile={profile}/>}
  </details>;
}

function UsagePeriod({base, profile}) {
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Fortaleza'}).format(new Date());
  const [rows, setRows] = useState(null);
  const [series, setSeries] = useState('');
  const [message, setMessage] = useState('');
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function search(event) {
    event.preventDefault();
    const params = new URLSearchParams(new FormData(event.currentTarget));
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    setRows(null);
    setMessage('Consultando operações…');
    try {
      const data = await request(base, profile, '/commercial/model-usage?' + params, {signal:active.signal});
      if (active.signal.aborted) return;
      setRows(data);
      setSeries(String(data[0]?.series || ''));
      setMessage(data.length ? '' : 'Nenhuma análise concluída nesse período.');
    } catch (error) {
      if (!active.signal.aborted) setMessage(error.message);
    }
  }

  const contracts = new Map(rows?.map(row => [row.series, row.company + ' · ' + row.contract]));
  return <section>
    <form onSubmit={search} onChange={() => {controller.current?.abort(); setRows(null); setMessage('');}}>
      <label>Início<input name="start" type="date" defaultValue={today.slice(0,8)+'01'} required/></label>
      <label>Fim<input name="end" type="date" defaultValue={today} required/></label>
      <button>Consultar uso da IA</button>
    </form>
    <p role="status">{message}</p>
    {contracts.size > 0 && <>
      <label>Empresa e contrato<select value={series} onChange={event => setSeries(event.target.value)}>
        {[...contracts].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <Simulation key={series} rows={rows.filter(row => String(row.series) === series)}/>
    </>}
  </section>;
}

function Simulation({rows}) {
  const [estimate, setEstimate] = useState(null);
  const models = [...new Set(rows.map(row => row.model))];
  const operations = rows.reduce((sum, row) => sum + row.operations, 0);

  function estimateCost(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const total = rows.reduce((sum, row) => {
      const i = models.indexOf(row.model);
      return sum + (row.inputs * Number(values.get('in'+i)) + row.outputs * Number(values.get('out'+i))) / 1000000;
    }, 0);
    setEstimate({total, revenue:Number(values.get('revenue')), limit:Number(values.get('limit'))});
  }

  return <>
    <p>{operations} {operations === 1 ? 'análise concluída' : 'análises concluídas'} na demonstração. Horário de Fortaleza.</p>
    <ul>{rows.map((row, i) => <li key={i}>
      {functions[row.action]} · {row.provider} · {row.model} · {row.method === 'embed' ? 'Comparação de temas' : 'Geração'}
      <p>{row.operations} {row.operations === 1 ? 'operação' : 'operações'} · {row.inputs} tokens de entrada · {row.outputs} de saída</p>
      <small>Modelo {row.digest?.slice(0,12)} · instruções v{row.version}</small>
    </li>)}</ul>
    <form onSubmit={estimateCost} onChange={() => setEstimate(null)}>
      <p>Informe os preços de referência em reais por milhão de tokens para simular o custo do período.</p>
      {models.map((model, i) => <fieldset key={model}><legend>{model}</legend>
        <label>Entrada (R$)<input type="number" min="0" step="any" name={'in'+i} required/></label>
        <label>Saída (R$)<input type="number" min="0" step="any" name={'out'+i} required/></label>
      </fieldset>)}
      <label>Receita do contrato no período (R$, opcional)<input type="number" min="0.01" step="0.01" name="revenue"/></label>
      <label>Limite de custo no período (R$, opcional)<input type="number" min="0.01" step="0.01" name="limit"/></label>
      <button>Simular custo</button>
    </form>
    {estimate && <div role="status">
      <p>Custo estimado de {money.format(estimate.total)} · média de {money.format(estimate.total/operations)} por análise.</p>
      {estimate.revenue > 0 && <p>O custo estimado representa {percent.format(estimate.total/estimate.revenue)} da receita informada.</p>}
      {estimate.limit > 0 && <p>{percent.format(estimate.total/estimate.limit)} do limite informado.
        {estimate.total >= estimate.limit && ' O custo estimado atingiu ou ultrapassou o limite.'}</p>}
    </div>}
  </>;
}
