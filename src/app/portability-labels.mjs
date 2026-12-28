function duplicates(values) {
  const seen=new Set(), repeated=new Set();
  for(const value of values){
    if(seen.has(value))repeated.add(value);
    seen.add(value);
  }
  return repeated;
}

// The restored row has its own local ID. Keep the source reference on every screen.
export function cycleLabels(cycles) {
  const repeated=duplicates(cycles.map(c=>(c.source || c.id)?.slice(0,8)));
  return cycles.map(cycle=>{
    const source=cycle.source || cycle.id;
    const short=source?.slice(0,8);
    return [cycle.year,repeated.has(short)?source:short,cycle.name].filter(Boolean).join(' · ');
  });
}

export function originalLabels(files, executions = []) {
  const scopes = new Map();
  if (Array.isArray(executions)) {
    for (const row of executions) {
      if (typeof row?.scope === 'string' && row.scope.trim()) {
        scopes.set([row.measure, row.execution, row.revision].join('/'), row.scope);
      }
    }
  }
  const labels=files.map(f=>{
    const activities=f.kind==='journey_evidence' && f.links?.length ? ' · Jornada '+f.links.join(', ') : '';
    const scope=f.kind==='execution_evidence' && scopes.get([f.links?.[0], f.id, f.revision].join('/'));
    return 'Baixar '+f.name+' · versão '+f.revision+activities+(scope?' · Execução · '+scope:'');
  });
  const repeated=duplicates(labels);
  const codes=files.map(f=>f.id.slice(0,8));
  const collisions=duplicates(codes);
  return labels.map((label,i)=>{
    if(!repeated.has(label))return label;
    return label+' · '+(collisions.has(codes[i]) ? files[i].entry : codes[i]);
  });
}
