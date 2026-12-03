'use client';

import { useEffect, useRef, useState } from 'react';
import JourneyMail from './journey-mail';
import { request } from './demo-request';

import ProgramDetails from './program-details';


export default function ProgramSummary({ base, profile, url, opened, close }) {
  const [doc, setDoc] = useState(null);
  const [message, setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const pending = useRef(null);
  const panel = useRef(null);
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    setBusy(true);
    request(base, profile, url + '/summary', { signal: controller.signal }).then((latest) => {
      if (!controller.signal.aborted) { setDoc(latest); setMessage(''); }
    }).catch((err) => { if (!controller.signal.aborted) setMessage(err.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    panel.current?.focus();
    return () => controller.abort();
  }, [base, profile, url, opened]);
  if (!opened) return null;
  async function generate() {
    setBusy(true);
    pending.current ||= crypto.randomUUID();
    try {
      const snapshot = await request(base,profile,url + '/summary',{ method:'POST', body:{ id:pending.current } });
      setDoc(snapshot); pending.current = null; setMessage('Resumo gerado. Confira os dados antes de baixar.');
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }
  async function download() {
    try {
      const blob = await request(base,profile,url + '/summary/' + doc.id + '/pdf',{ binary:true });
      const link = document.createElement('a'); const href = URL.createObjectURL(blob);
      link.href=href; link.download='resumo-do-programa.pdf'; link.click();
      setTimeout(() => URL.revokeObjectURL(href),1000);
    } catch (err) { setMessage(err.message); }
  }
  return <section aria-label="Prévia do resumo do programa" ref={panel} tabIndex={-1}>
    <h5>Resumo para o comitê</h5>
    <p role="status">{message || (!busy && !doc ? 'Gere o primeiro resumo para conferir as atividades deste ciclo.' : '')}</p>
    <button type="button" disabled={busy} onClick={generate}>{doc ? 'Gerar versão atualizada' : 'Gerar resumo'}</button>
    {doc && <>
      <ProgramDetails doc={doc}/>
      <button type="button" disabled={busy} onClick={download}>Baixar PDF desta versão</button>
      <JourneyMail base={base} profile={profile} url={url} summary={doc.id}/>
    </>}
    <button type="button" onClick={close}>Fechar prévia</button>
  </section>;
}
