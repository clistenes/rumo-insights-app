import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  devIndicators: false,
  trailingSlash: true,
};

export default (phase) => ({
  ...nextConfig,
  env: {
    NEXT_PUBLIC_RUMO_DEMO: String(
      phase === PHASE_DEVELOPMENT_SERVER && process.env.NEXT_PUBLIC_RUMO_DEMO === 'true'
    ),
  },
});
