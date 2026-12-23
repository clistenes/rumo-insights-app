// The restored row has its own local ID. Keep the source reference on every screen.
export function cycleLabels(cycles) {
  const seen=new Set(), repeated=new Set();
  for(const cycle of cycles){
    const code=(cycle.source || cycle.id)?.slice(0,8);
    if(seen.has(code))repeated.add(code);
    seen.add(code);
  }
  return cycles.map(cycle=>{
    const source=cycle.source || cycle.id;
    const short=source?.slice(0,8);
    return [cycle.year,repeated.has(short)?source:short,cycle.name].filter(Boolean).join(' · ');
  });
}
