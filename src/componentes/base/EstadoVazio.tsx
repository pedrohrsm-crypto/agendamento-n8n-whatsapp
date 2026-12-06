import type { ReactNode } from 'react'
import estilos from '../ui.module.css'

/** Estado vazio, carregando ou erro: folha de agenda em branco, uma frase curta e (opcional) uma ação. */
export function EstadoVazio({ frase, acao }: Readonly<{ frase: string; acao?: ReactNode }>) {
  return (
    <div className={estilos.estado} data-testid="estado-vazio">
      <svg
        className={estilos.ilustracao}
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="12" y="8" width="40" height="48" rx="4" />
        <path d="M12 20h40" />
        <path d="M20 30h24M20 38h16M20 46h10" />
        <path d="M46 12a4 4 0 0 0 4 4 5 5 0 1 1-4-4Z" />
      </svg>
      <p>{frase}</p>
      {acao}
    </div>
  )
}
