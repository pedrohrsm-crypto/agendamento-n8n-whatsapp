// WhatsApp Cloud API (Meta). Só é criado no modo real, com token e id do número. O token nunca vai para log nem para erro.
import { ErroWhatsApp, type EnviadorWhatsApp } from './tipos'

export const VERSAO_GRAPH = 'v21.0'
export const IDIOMA_TEMPLATE = 'pt_BR'
const TIMEOUT_MS = 10_000

export type Buscador = (entrada: string, init: RequestInit) => Promise<Response>

interface RespostaGraph {
  messages?: { id?: string }[]
  error?: { message?: string; code?: number }
}

export function urlDeMensagens(idNumeroTelefone: string): string {
  return `https://graph.facebook.com/${VERSAO_GRAPH}/${encodeURIComponent(idNumeroTelefone)}/messages`
}

export function criarWhatsAppCloud(token: string, idNumeroTelefone: string, buscar: Buscador = (u, i) => fetch(u, i)): EnviadorWhatsApp {
  return {
    modo: 'real',
    async enviar(m) {
      let resposta: Response
      try {
        resposta = await buscar(urlDeMensagens(idNumeroTelefone), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: m.telefone.replace(/^\+/, ''),
            type: 'template',
            template: {
              name: m.template,
              language: { code: IDIOMA_TEMPLATE },
              components: [{ type: 'body', parameters: m.parametros.map((text) => ({ type: 'text', text })) }],
            },
          }),
        })
      } catch (erro) {
        throw new ErroWhatsApp(`Não foi possível falar com a Cloud API: ${erro instanceof Error ? erro.name : 'erro desconhecido'}`)
      }

      let corpo = null as RespostaGraph | null
      try {
        corpo = (await resposta.json()) as RespostaGraph
      } catch {
        corpo = null
      }
      if (!resposta.ok) {
        const motivo = corpo?.error?.message ? `: ${corpo.error.message}` : ''
        throw new ErroWhatsApp(`A Cloud API respondeu HTTP ${resposta.status}${motivo}`)
      }
      const idExterno = corpo?.messages?.[0]?.id
      if (!idExterno) throw new ErroWhatsApp('A Cloud API não devolveu o id da mensagem')
      return { idExterno }
    },
  }
}
