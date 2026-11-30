import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
};

export default (phase) => ({
  ...nextConfig,
  env: {
    NEXT_PUBLIC_RUMO_DEMO: String(
      phase === PHASE_DEVELOPMENT_SERVER && process.env.NEXT_PUBLIC_RUMO_DEMO === 'true'
    ),
  },
});
