export const statuses = {
  draft: 'Em preparação', scheduled: 'Agendada', open: 'Aberta', suspended: 'Suspensa',
  expired: 'Prazo vencido', closed: 'Encerrada',
};

export const compactLimit = 6;

export const fold = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function cycleOptions(rows) {
  const names = new Map();
  const codes = new Set(), collisions = new Set();
  for (const row of rows) {
    const code = row.id.slice(0, 8);
    if (codes.has(code)) collisions.add(code);
    codes.add(code);
    const name = fold(row.name);
    names.set(name, (names.get(name) || 0) + 1);
  }
  return rows.map(row => {
    const code = row.id.slice(0, 8);
    const suffix = collisions.has(code) ? row.id : code;
    const label = [row.name, row.mode === 'test' && 'Teste isolado', statuses[row.status],
      row.closed && new Date(row.closed).toLocaleDateString('pt-BR'),
      (rows.length > compactLimit || names.get(fold(row.name)) > 1) && suffix].filter(Boolean).join(' · ');
    const text = row.displayLabel || label;
    return {id: row.id, status: row.status, label:text, search: fold(text + ' ' + row.id)};
  });
}

export function matchingCycles(options, text, status) {
  const terms = fold(text).split(/\s+/);
  return options.filter(o => (!status || status === o.status) && terms.every(term => o.search.includes(term)));
}
