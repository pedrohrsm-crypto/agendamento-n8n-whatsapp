// Modo de demonstração pública (DEMO_SOMENTE_LEITURA): toda escrita é recusada num lugar só.
import { obterConfig } from './config'

export const CODIGO_DEMO_SOMENTE_LEITURA = 'demo_somente_leitura'
export const MENSAGEM_DEMO_SOMENTE_LEITURA = 'Demonstração somente leitura: rode localmente para reservar.'

export function demoSomenteLeitura(): boolean {
  return obterConfig().demo.somenteLeitura
}

/**
 * Primeira linha de toda rota de escrita: `null` fora da demonstração; na demonstração, o 403 pronto
 * (`{ erro: { codigo, mensagem } }`), devolvido antes de ler o corpo, a chave ou o banco.
 */
export function bloquearEscritaNaDemo(): Response | null {
  if (!demoSomenteLeitura()) return null
  return Response.json(
    { erro: { codigo: CODIGO_DEMO_SOMENTE_LEITURA, mensagem: MENSAGEM_DEMO_SOMENTE_LEITURA } },
    { status: 403 },
  )
}
