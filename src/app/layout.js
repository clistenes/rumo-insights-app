import './rumo.css';

export const viewport = {width:'device-width', initialScale:1, viewportFit:'cover'};

export const metadata = {
  title: 'Rumo Insights',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" data-theme="light">
      <body>{children}</body>
    </html>
  );
}
