import type { CSSProperties } from 'react'
import { horasDaRegua, ladoDoRotulo, posicaoAgora } from './regua'
import estilos from './regua.module.css'

interface Props {
  inicioHora: number
  fimHora: number
  /** HH:MM no fuso de exibição (use `utcParaLocal(new Date()).hora`, calculado no servidor a cada requisição). */
  agora?: string | null
  /** De quantas em quantas horas aparece o número (as marcas aparecem a cada hora). */
  passoRotulo?: number
}

/**
 * Régua de horários (elemento-assinatura): marcas por hora e a marca "agora" em açafrão.
 * Descrita por `aria-label` (o desenho é decorativo), e a hora atual também aparece em texto.
 */
export function ReguaHorarios({ inicioHora, fimHora, agora = null, passoRotulo = 2 }: Readonly<Props>) {
  const posicao = posicaoAgora(inicioHora, fimHora, agora)
  const total = fimHora - inicioHora
  const descricao = `Régua de horários, das ${inicioHora}h às ${fimHora}h${posicao !== null && agora ? `; agora são ${agora}` : ''}`
  const em = (valor: number) => ({ '--posicao': `${valor}%` }) as CSSProperties
  return (
    <div className={estilos.regua} role="img" aria-label={descricao} data-testid="regua-horarios">
      <div className={estilos.trilha} aria-hidden="true">
        {horasDaRegua(inicioHora, fimHora).map((hora) => {
          const rotulada = (hora - inicioHora) % passoRotulo === 0
          return (
            <span key={hora} className={rotulada ? estilos.marcaForte : estilos.marca} style={em(((hora - inicioHora) / total) * 100)}>
              {rotulada ? <span className={estilos.numero}>{hora}h</span> : null}
            </span>
          )
        })}
        {posicao !== null ? (
          <span className={estilos.agora} style={em(posicao)} data-testid="regua-agora">
            <span className={ladoDoRotulo(posicao) === 'esquerda' ? estilos.agoraRotuloEsquerda : estilos.agoraRotulo}>agora {agora}</span>
          </span>
        ) : null}
      </div>
    </div>
  )
}
