'use client';

import IndividualAccess from './individual-access';
import { useState } from 'react';
import { Entry } from './workspace-shell';

const apiBaseURL = process.env.NEXT_PUBLIC_API_BASE_URL;
const AccessDemo = process.env.NEXT_PUBLIC_RUMO_DEMO === 'true'
  ? require('./access-demo').default
  : null;

export default function HomePage() {
  const [status, setStatus] = useState('');
  const [checking, setChecking] = useState(false);

  async function checkConnection() {
    setChecking(true);
    setStatus('Verificando conexão…');

    try {
      const response = await fetch(new URL('/readyz', apiBaseURL), {
        signal: AbortSignal.timeout(5000),
      });
      setStatus(response.ok ? 'API conectada ao banco.' : 'API sem conexão com o banco.');
    } catch {
      setStatus('API indisponível.');
    } finally {
      setChecking(false);
    }
  }

  if (apiBaseURL && process.env.NEXT_PUBLIC_RUMO_LOGIN === 'true') {
    return <IndividualAccess base={apiBaseURL}/>;
  }
  const connection = <div className="connection">
    {apiBaseURL ? <button className="secondary" type="button" onClick={checkConnection} disabled={checking}>
      Verificar conexão
    </button> : <p>Configure a URL da API para verificar a conexão.</p>}
    <p role="status">{status}</p>
  </div>;
  if (apiBaseURL && AccessDemo) return <AccessDemo apiBaseURL={apiBaseURL} connection={connection}/>;
  return <Entry><h1>Acesso da empresa</h1>{connection}</Entry>;
}
