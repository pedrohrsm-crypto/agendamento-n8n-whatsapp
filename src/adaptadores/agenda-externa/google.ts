// Google Agenda pela API freeBusy. Só é criado no modo real (com token). Nunca registra o token.
import { ErroAgendaExterna, type AgendaExterna, type Bloqueio } from './tipos'

export const URL_FREEBUSY = 'https://www.googleapis.com/calendar/v3/freeBusy'
export const TITULO_OCUPADO = 'Ocupado (Google Agenda)'
const TIMEOUT_MS = 10_000

export type Buscador = (entrada: string, init: RequestInit) => Promise<Response>

interface RespostaFreeBusy {
  calendars?: Record<string, { busy?: { start?: string; end?: string }[]; errors?: { reason?: string }[] }>
}

/** Converte a resposta da freeBusy em bloqueios. Lança ErroAgendaExterna se o calendário vier com erro. */
export function mapearFreeBusy(resposta: unknown, agendaExternaId: string): Bloqueio[] {
  const calendario = (resposta as RespostaFreeBusy | null)?.calendars?.[agendaExternaId]
  if (!calendario) {
    throw new ErroAgendaExterna(`Resposta da freeBusy sem o calendário ${agendaExternaId}`)
  }
  if (calendario.errors && calendario.errors.length > 0) {
    const motivos = calendario.errors.map((e) => e.reason ?? 'desconhecido').join(', ')
    throw new ErroAgendaExterna(`A freeBusy recusou o calendário ${agendaExternaId}: ${motivos}`, calendario.errors)
  }
  const bloqueios: Bloqueio[] = []
  for (const faixa of calendario.busy ?? []) {
    const inicio = new Date(faixa.start ?? '')
    const fim = new Date(faixa.end ?? '')
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime()) || inicio >= fim) {
      throw new ErroAgendaExterna('Faixa ocupada inválida na resposta da freeBusy', faixa)
    }
    bloqueios.push({ inicio, fim, titulo: TITULO_OCUPADO })
  }
  return bloqueios
}

export function criarAgendaGoogle(token: string, buscar: Buscador = (u, i) => fetch(u, i)): AgendaExterna {
  return {
    modo: 'real',
    async listarBloqueios(agendaExternaId, de, ate) {
      let resposta: Response
      try {
        resposta = await buscar(URL_FREEBUSY, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: JSON.stringify({
            timeMin: de.toISOString(),
            timeMax: ate.toISOString(),
            items: [{ id: agendaExternaId }],
          }),
        })
      } catch (erro) {
        throw new ErroAgendaExterna(`Não foi possível falar com a freeBusy: ${erro instanceof Error ? erro.message : String(erro)}`)
      }
      if (!resposta.ok) {
        throw new ErroAgendaExterna(`A freeBusy respondeu HTTP ${resposta.status}`, { status: resposta.status })
      }
      let corpo: unknown
      try {
        corpo = await resposta.json()
      } catch {
        throw new ErroAgendaExterna('A freeBusy devolveu um corpo que não é JSON')
      }
      return mapearFreeBusy(corpo, agendaExternaId)
    },
  }
}
