import type { ReactNode } from 'react'
import { Icone, type NomeIcone } from './Icones'
import estilos from '../ui.module.css'

export type VarianteChip = 'neutro' | 'agora' | 'sucesso' | 'erro'

/** Chip em pílula: o status vem sempre em palavra, com ícone opcional (nunca só pela cor). */
export function Chip({ variante = 'neutro', icone, children }: Readonly<{ variante?: VarianteChip; icone?: NomeIcone; children: ReactNode }>) {
  return (
    <span className={`${estilos.chip} ${estilos[`chip--${variante}`]}`}>
      {icone ? <Icone nome={icone} /> : null}
      {children}
    </span>
  )
}
