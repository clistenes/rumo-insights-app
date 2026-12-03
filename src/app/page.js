'use client';

import IndividualAccess from './individual-access';
import { useState } from 'react';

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

  return (
    <main>
      <h1>Rumo Insights</h1>
      {apiBaseURL && process.env.NEXT_PUBLIC_RUMO_LOGIN === 'true' && <IndividualAccess base={apiBaseURL}/>}
      {apiBaseURL ? (
        <button type="button" onClick={checkConnection} disabled={checking}>
          Verificar conexão
        </button>
      ) : (
        <p>Configure a URL da API para verificar a conexão.</p>
      )}
      <p role="status">{status}</p>
      {apiBaseURL && AccessDemo && <AccessDemo apiBaseURL={apiBaseURL} />}
    </main>
  );
}
