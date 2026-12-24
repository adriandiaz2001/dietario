import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/archivo/wdth.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Dietario: tu día, tus hábitos y tus cuentas', template: '%s · Dietario' },
  description: 'Un panel personal para llevar tareas, hábitos, ánimo y dinero en la misma hoja. Pruébalo sin registrarte.',
  applicationName: 'Dietario',
  appleWebApp: { capable: true, title: 'Dietario', statusBarStyle: 'default' },
  openGraph: { title: 'Dietario', description: 'Tu día, tus hábitos y tus cuentas en la misma hoja.', locale: 'es_ES', type: 'website' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffd12e' }, { media: '(prefers-color-scheme: dark)', color: '#171513' }] };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>;
}
