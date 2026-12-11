import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Montserrat } from 'next/font/google';
import './globals.css';

const titulo = Montserrat({ variable: '--fuente-titulo', subsets: ['latin'] });
const texto = Inter({ variable: '--fuente-texto', subsets: ['latin'] });
const mono = JetBrains_Mono({ variable: '--fuente-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Registro de Garantías · Variedades Alejandra',
  description: 'Control de documentos de garantía de Variedades Alejandra',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className={`${titulo.variable} ${texto.variable} ${mono.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
