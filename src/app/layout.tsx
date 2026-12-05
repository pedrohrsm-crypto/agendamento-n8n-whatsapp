import type { Metadata, Viewport } from 'next'
import { demoSomenteLeitura } from '@/lib/demo'
import './globals.css'

export const metadata: Metadata = {
  title: 'Agendamento — estúdio',
  description: 'Agende seu horário on-line com os profissionais do estúdio.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function LayoutRaiz({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="pular-conteudo" href="#principal">
          Pular para o conteúdo
        </a>
        <header className="cabecalho">
          <div className="conteudo">
            <p className="cabecalho__marca">Estúdio — agendamento</p>
          </div>
        </header>
        {demoSomenteLeitura() ? (
          <div className="aviso-demo" data-testid="aviso-demo">
            <p className="conteudo">Demonstração somente leitura, com dados fictícios: navegue pelas telas; para reservar, rode localmente.</p>
          </div>
        ) : null}
        <main id="principal" className="conteudo">
          {children}
        </main>
      </body>
    </html>
  )
}
