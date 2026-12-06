import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { SCRIPT_TEMA_INICIAL } from '@/componentes/base/tema'
import './globals.css'

// Fontes locais (sem CDN): os .woff2 e a licença OFL ficam em ./fontes. Títulos em Fraunces, texto em Inter,
// horários e identificadores em JetBrains Mono. `display: swap` mostra o texto já com a fonte reserva.
const fonteTitulo = localFont({
  src: './fontes/fraunces-latin-700-normal.woff2',
  weight: '700',
  style: 'normal',
  display: 'swap',
  variable: '--fonte-carregada-titulo',
})

const fonteBase = localFont({
  src: [
    { path: './fontes/inter-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fontes/inter-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fontes/inter-latin-600-normal.woff2', weight: '600', style: 'normal' },
  ],
  display: 'swap',
  variable: '--fonte-carregada-base',
})

const fonteMono = localFont({
  src: './fontes/jetbrains-mono-latin-500-normal.woff2',
  weight: '500',
  style: 'normal',
  display: 'swap',
  variable: '--fonte-carregada-mono',
})

export const metadata: Metadata = {
  title: 'Agendamento — estúdio',
  description: 'Agende seu horário on-line com os profissionais do estúdio.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

/** Raiz comum às duas áreas: fontes, tema aplicado antes da pintura e o atalho "Pular para o conteúdo". Cabeçalho e conteúdo vêm do layout de cada área. */
export default function LayoutRaiz({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // O script abaixo grava data-tema e data-area no <html> antes da hidratação; por isso o aviso é suprimido só aqui.
    <html lang="pt-BR" className={`${fonteTitulo.variable} ${fonteBase.variable} ${fonteMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INICIAL }} />
      </head>
      <body>
        <a className="pular-conteudo" href="#principal">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  )
}
