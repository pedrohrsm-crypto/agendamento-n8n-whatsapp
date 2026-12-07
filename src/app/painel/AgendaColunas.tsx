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
  // Destino de uma rolagem pedida pelo botão: enquanto ela anda, os eventos de rolagem não mexem no botão marcado.
  const destino = useRef<number | null>(null)

  function irPara(indice: number) {
    const el = faixa.current
    if (!el) return
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: indice * el.clientWidth, behavior: reduzir ? 'auto' : 'smooth' })
    destino.current = Math.round(el.scrollLeft / el.clientWidth) === indice ? null : indice
    setAtual(indice)
  }

  function aoRolar() {
    const el = faixa.current
    if (!el || el.clientWidth === 0) return
    const indice = Math.round(el.scrollLeft / el.clientWidth)
    if (destino.current !== null) {
      if (indice === destino.current) destino.current = null
      return
    }
    setAtual(indice)
  }

  return (
    <>
      <div className={estilos.seletor} role="group" aria-label="Profissional" data-testid="seletor-profissional">
        {profissionais.map((p, i) => (
          <button key={p.id} type="button" aria-label={p.nome} aria-pressed={i === atual} onClick={() => irPara(i)}>
            {p.nome.split(' ')[0]}
          </button>
        ))}
      </div>
      <div ref={faixa} className={estilos.grade} onScroll={aoRolar} onScrollEnd={() => (destino.current = null)}>
        {children}
      </div>
    </>
  )
}
