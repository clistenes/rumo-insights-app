'use client';

import {allowJourneyNavigation} from './journey-activity-form';

export default function JourneyStages({tasks, current, change, selector, children}) {
  const stages = new Map();
  for (const task of tasks) {
    if (!stages.has(task.stage)) stages.set(task.stage, []);
    stages.get(task.stage).push(task);
  }
  async function go(items) {
    if (!items.some(item => item.id === current)) {
      if (!await allowJourneyNavigation()) return;
      change(items[0].id);
    }
    selector.current?.focus();
  }
  return <div className="j-layout">
    <nav className="j-nav" aria-label="Etapas da Jornada">
      {[...stages].map(([stage, items], index) => <button key={stage} type="button"
        aria-current={items.some(item=>item.id === current) ? 'step' : undefined} onClick={()=>go(items)}>
        <span aria-hidden="true">{index+1}</span>
        <span>{stage}<small>{items.length} {items.length===1?'atividade':'atividades'}</small></span>
      </button>)}
    </nav>
    <div className="j-body">{children}</div>
  </div>;
}
