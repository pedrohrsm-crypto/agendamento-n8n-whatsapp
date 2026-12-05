import { obterConfig, type Config } from '../../lib/config'
import { criarWhatsAppCloud, type Buscador } from './cloud'
import { criarWhatsAppSimulado } from './simulado'
import type { EnviadorWhatsApp } from './tipos'

export type { EnviadorWhatsApp, MensagemTemplate } from './tipos'
export { ErroWhatsApp } from './tipos'

/** Sem chave nunca quebra: a config já devolve "simulado", e o aviso do WhatsApp sai no log (sem valores). */
export function criarEnviadorWhatsApp(config: Config, buscar?: Buscador): EnviadorWhatsApp {
  const { modo, token, idNumeroTelefone } = config.whatsapp
  if (modo === 'real' && token && idNumeroTelefone) return criarWhatsAppCloud(token, idNumeroTelefone, buscar)
  return criarWhatsAppSimulado()
}

const guarda = globalThis as typeof globalThis & { __enviadorWhatsApp?: EnviadorWhatsApp }

/** Enviador do processo, criado uma vez. */
export function obterEnviadorWhatsApp(): EnviadorWhatsApp {
  if (!guarda.__enviadorWhatsApp) {
    const config = obterConfig()
    const avisos = config.avisos.filter((a) => a.includes('WHATSAPP'))
    if (avisos.length > 0) console.warn(`[whatsapp] ${avisos.join(' | ')}`)
    guarda.__enviadorWhatsApp = criarEnviadorWhatsApp(config)
  }
  return guarda.__enviadorWhatsApp
}
