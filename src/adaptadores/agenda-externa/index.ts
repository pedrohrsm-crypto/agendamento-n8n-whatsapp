import { obterConfig, type Config } from '../../lib/config'
import { criarAgendaGoogle, type Buscador } from './google'
import { criarAgendaSimulada } from './simulado'
import type { AgendaExterna } from './tipos'

export type { AgendaExterna, Bloqueio } from './tipos'
export { ErroAgendaExterna } from './tipos'

/**
 * Cria o adaptador conforme a config. Sem chave nunca quebra: a config já devolve "simulado".
 * Os avisos da config (ex.: modo real sem chave que caiu no simulado) saem no log, num único `console.warn`.
 */
export function criarAgendaExterna(config: Config, buscar?: Buscador): AgendaExterna {
  if (config.avisos.length > 0) {
    console.warn(`[config] ${config.avisos.join(' | ')}`)
  }
  const { modo, token } = config.agendaExterna
  if (modo === 'real' && token) return criarAgendaGoogle(token, buscar)
  return criarAgendaSimulada()
}

const guarda = globalThis as typeof globalThis & { __agendaExterna?: AgendaExterna }

/** Adaptador do processo: criado (e o aviso emitido) uma única vez. */
export function obterAgendaExterna(): AgendaExterna {
  guarda.__agendaExterna ??= criarAgendaExterna(obterConfig())
  return guarda.__agendaExterna
}
