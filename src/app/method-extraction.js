'use client';

import {useEffect, useRef, useState} from 'react';

function option(text) {
  const match = text.match(/^(.+?)\s*=\s*(-?\d+(?:[.,]\d+)?)$/);
  if (!match) return {label:text, score:null};
  const value = Number(match[2].replace(',', '.'));
  return {label:match[1].trim(), score:Number.isFinite(value) ? value : null};
}

function appendLines(definition, lines) {
  const items = [...definition.items];
  const dimensions = [...definition.dimensions];
  for (const {role, text, number} of lines) {
    const reference = 'linha ' + number;
    if (role === 'item') {
      items.push({id:'', text, reference:'Questionário, ' + reference, options:[]});
    } else if (role === 'option') {
      const item = items.at(-1);
      if (!item) throw new Error('Indique o item que recebe a opção da ' + reference + '.');
      items[items.length-1] = {...item, options:[...(item.options || []), option(text)]};
    } else if (role === 'dimension') {
      dimensions.push({id:'', name:text, reference:'Manual, ' + reference, items:[], operation:'', decimals:null, interpretation:'', bands:[]});
    } else if (role === 'criterion') {
      const dimension = dimensions.at(-1);
      if (!dimension) throw new Error('Indique a dimensão que recebe o critério da ' + reference + '.');
      dimensions[dimensions.length-1] = {...dimension, reference:dimension.reference + '. ' + reference + ' · ' + text};
    }
  }
  return {...definition, items, dimensions};
}

export default function MethodExtraction({individual,proposal, kind, access, definition, setDefinition}) {
  const [lines, setLines] = useState([]);
  const [start, setStart] = useState(1);
  const [next, setNext] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const current = useRef(null);
  const manual = kind === 'manual';
  const source = manual ? 'manual' : 'questionário';
  useEffect(() => () => current.current?.abort(), []);

  async function analyze() {
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    setMessage('');
    try {
      const result = await access('/' + proposal.id + '/suggest', {
        method:'POST', body:{kind, start, revision:proposal.revision}, signal:controller.signal,
      });
      if (controller.signal.aborted) return;
      setLines(result.lines.map(line => {
        if (!manual && line.role === 'skip' && option(line.text).score !== null) {
          return {...line, role:'option'};
        }
        return line;
      }));
      setNext(result.next);
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error.message);
    } finally {
      if (current.current === controller) setBusy(false);
    }
  }

  function finish(apply) {
    try {
      if (apply) setDefinition(appendLines(definition, lines));
      setStart(next);
      setLines([]);
      setMessage(apply ? 'Trecho acrescentado. Confira e salve os critérios em rascunho.' : 'Trecho descartado.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  return <section>
    {busy ? <button type="button" onClick={() => {current.current.abort(); setBusy(false);}}>Cancelar análise do {source}</button>
      : !lines.length && start && <button type="button" onClick={analyze}>Analisar {source} com {individual?'regras locais':'IA local'} · linha {start}</button>}
    <p role="status">{busy ? 'Analisando o ' + source + '…' : message}</p>
    {lines.length > 0 && <>
      <p>{manual ? 'Cada critério será anexado à referência da última dimensão. Confira a fórmula no manual.'
        : 'Cada opção será vinculada ao último item. Confira os valores indicados com o sinal de igual.'}</p>
      {lines.map((line, index) => <label key={line.number} style={{overflowWrap:'anywhere'}}>
        Linha {line.number} · {line.text}
        <select value={line.role} onChange={event => setLines(lines.map((entry, i) =>
          i === index ? {...entry, role:event.target.value} : entry))}>
          {manual ? <><option value="dimension">Dimensão</option><option value="criterion">Critério</option></>
            : <><option value="item">Item</option><option value="option">Opção</option></>}
          <option value="skip">Ignorar</option>
        </select>
      </label>)}
      <button type="button" disabled={lines.every(line => line.role === 'skip')} onClick={() => finish(true)}>Acrescentar trecho do {source}</button>
      <button type="button" onClick={() => finish(false)}>Descartar trecho do {source}</button>
    </>}
  </section>;
}
