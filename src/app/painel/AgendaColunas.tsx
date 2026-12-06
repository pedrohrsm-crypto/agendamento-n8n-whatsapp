'use client'

import { useRef, useState, type ReactNode } from 'react'
import estilos from './painel.module.css'

export interface ProfissionalDaAgenda {
  id: string
  nome: string
}

/**
 * Agenda do dia: no desktop, uma coluna por profissional; em tela estreita, uma profissional por vez
 * (rolagem interna com encaixe), com o seletor logo acima. Todas as colunas ficam sempre no HTML (A9).
 */
export function AgendaColunas({ profissionais, children }: Readonly<{ profissionais: ProfissionalDaAgenda[]; children: ReactNode }>) {
  const faixa = useRef<HTMLDivElement>(null)
  const [atual, setAtual] = useState(0)

  function irPara(indice: number) {
    const el = faixa.current
    if (!el) return
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: indice * el.clientWidth, behavior: reduzir ? 'auto' : 'smooth' })
    setAtual(indice)
  }

  function aoRolar() {
    const el = faixa.current
    if (el && el.clientWidth > 0) setAtual(Math.round(el.scrollLeft / el.clientWidth))
  }

  return (
    <>
      <div className={estilos.seletor} role="group" aria-label="Profissional" data-testid="seletor-profissional">
        {profissionais.map((p, i) => (
          <button key={p.id} type="button" aria-pressed={i === atual} onClick={() => irPara(i)}>
            {p.nome.split(' ')[0]}
          </button>
        ))}
      </div>
      <div ref={faixa} className={estilos.grade} onScroll={aoRolar}>
        {children}
      </div>
    </>
  )
}
