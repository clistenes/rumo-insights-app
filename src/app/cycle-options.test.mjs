import assert from 'node:assert/strict';
import test from 'node:test';
import {cycleOptions,matchingCycles} from './cycle-options.mjs';

test('identifica homônimos mesmo com os primeiros oito caracteres iguais', () => {
  const rows = [
    {name:'Avaliação', id:'12345678-abcd', status:'draft'},
    {name:'Avaliacao', id:'12345678-ef00', status:'draft'},
    {name:'Piloto', id:'87654321-abcd', mode:'test'},
  ];
  const options = cycleOptions(rows);
  assert.deepEqual(options.map(row=>row.label), [
    'Avaliação · Em preparação · 12345678-abcd',
    'Avaliacao · Em preparação · 12345678-ef00',
    'Piloto · Teste isolado',
  ]);
  assert.deepEqual(matchingCycles(options,' EF00 AVALIAÇÃO ', 'draft'), [options[1]]);
  assert.deepEqual(matchingCycles(options,'piloto','open'), []);
  assert.deepEqual(matchingCycles(options,'',''),options);
});

test('busca por código e situação também encontra ciclos fora da primeira página', () => {
  const rows=Array.from({length:2000},(_,i)=>Object.freeze({
    id:String(i).padStart(8,'0')+'-abcd',name:'Coleta '+i,status:i%2?'open':'closed',
  }));
  const options=cycleOptions(rows);
  assert.equal(matchingCycles(options,'','open').length,1000);
  assert.deepEqual(matchingCycles(options,'00001999-abcd','open'),[options.at(-1)]);
  assert.equal(options.at(-1).label,'Coleta 1999 · Aberta · 00001999');
});
