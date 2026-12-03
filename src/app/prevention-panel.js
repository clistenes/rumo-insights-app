'use client';

import { useState } from 'react';
import ExecutionPlan from './execution-plan';

export default function PreventionPanel({ base, profile, path, cycle, refresh }) {
  const [open, setOpen] = useState(false);
  return <details id={'prevention-' + cycle.id} onToggle={(e) => setOpen(e.currentTarget.open)}>
    <summary>Plano de ação e prevenção</summary>
    {open && <ExecutionPlan base={base} profile={profile} path={path} onChange={refresh} />}
  </details>;
}
