'use client'

import { useSyncExternalStore } from 'react'
import estilos from '../../componentes/ui.module.css'
import estilosPainel from './painel.module.css'

export interface AbaPainel {
  id: string
  rotulo: string
}

function assinarHash(aviso: () => void): () => void {
  window.addEventListener('hashchange', aviso)
  return () => window.removeEventListener('hashchange', aviso)
}

/** Abas de pasta que levam às seções da mesma página (âncoras); `aria-current` na seção do endereço (Agenda de partida). */
export function AbasPainel({ abas }: Readonly<{ abas: AbaPainel[] }>) {
  const hash = useSyncExternalStore(
    assinarHash,
    () => window.location.hash.slice(1),
    () => '',
  )
  const ativa = abas.some((a) => a.id === hash) ? hash : abas[0]?.id
  return (
    <nav aria-label="Seções do painel" className={estilosPainel.abas}>
      <ul>
        {abas.map((aba) => (
          <li key={aba.id}>
            <a className={estilos.aba} href={`#${aba.id}`} aria-current={aba.id === ativa ? 'location' : undefined}>
              {aba.rotulo}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
