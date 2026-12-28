import assert from 'node:assert/strict';
import test from 'node:test';
import {cycleLabels, originalLabels} from './portability-labels.mjs';

test('o histórico mantém a referência de origem mesmo com outro código local', () => {
  const cycle = {id:'12345678-abcd', name:'Avaliação', year:2026};
  const restored = {...cycle, source:cycle.id, id:'87654321-ef00'};
  assert.deepEqual(cycleLabels([restored]), cycleLabels([cycle]));
  assert.deepEqual(cycleLabels([restored, {...cycle, id:'12345678-ef00'}]), [
    '2026 · 12345678-abcd · Avaliação', '2026 · 12345678-ef00 · Avaliação',
  ]);
});

test('atas de mesmo nome indicam as atividades e distinguem arquivos da mesma atividade', () => {
  const file = {name:'ata.txt', kind:'journey_evidence', revision:1, links:['1.1', '1.4']};
  const labels = originalLabels([
    {...file, id:'12345678-abcd', entry:'a/ata.txt'},
    {...file, id:'12345678-ef00', entry:'b/ata.txt'},
    {...file, id:'87654321-abcd', entry:'c/ata.txt', links:['1.2']},
  ]);
  assert.equal(new Set(labels).size, 3);
  assert.match(labels[0], /Jornada 1\.1, 1\.4/);
  assert.match(labels[2], /Jornada 1\.2/);
});

test('documentos não apresentam os códigos de fontes como atividades da Jornada', () => {
  const file = {id:'12345678-abcd', name:'plano.pdf', kind:'plan', revision:2, links:['98765432']};
  assert.deepEqual(originalLabels([file]), ['Baixar plano.pdf · versão 2']);
});

test('cada comprovante usa a abrangência da medida, execução e revisão exportadas', () => {
  const proof = {id:'abc', name:'comprovante.txt', kind:'execution_evidence', revision:2, links:['medida-a']};
  const rows = [
    {measure:'medida-a', execution:'abc', revision:2, scope:'Atendimento'},
    {measure:'medida-b', execution:'abc', revision:2, scope:'Oficina'},
  ];
  assert.deepEqual(originalLabels([proof, {...proof, links:['medida-b']}], rows), [
    'Baixar comprovante.txt · versão 2 · Execução · Atendimento',
    'Baixar comprovante.txt · versão 2 · Execução · Oficina',
  ]);
  assert.deepEqual(originalLabels([{...proof, revision:1}], rows), ['Baixar comprovante.txt · versão 1']);
  assert.deepEqual(originalLabels([proof]), ['Baixar comprovante.txt · versão 2']);
});
