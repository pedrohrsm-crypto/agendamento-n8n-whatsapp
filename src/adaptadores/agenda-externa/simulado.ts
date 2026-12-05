// Agenda externa simulada: bloqueios determinísticos por data e profissional, sem rede e sem chave.
import { localParaUtc, utcParaLocal } from '../../lib/tempo'
import type { AgendaExterna, Bloqueio } from './tipos'

const MS_DIA = 24 * 60 * 60 * 1000

/** Hash FNV-1a de 32 bits: estável entre execuções e plataformas. */
function hash(texto: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

const TITULOS = ['Compromisso pessoal', 'Consulta médica', 'Reunião externa', 'Curso']
const INICIOS = ['10:00', '11:00', '13:00', '14:00', '15:00']
const DURACOES_MIN = [60, 90, 120]

/** Bloqueio simulado de um dia local (ou nenhum): cerca de 1 dia em 3 tem compromisso. */
export function bloqueioSimuladoDoDia(agendaExternaId: string, data: string): Bloqueio | null {
  const h = hash(`${agendaExternaId}|${data}`)
  if (h % 3 !== 0) return null
  const inicio = localParaUtc(data, INICIOS[(h >>> 4) % INICIOS.length] ?? '10:00')
  const duracao = DURACOES_MIN[(h >>> 8) % DURACOES_MIN.length] ?? 60
  return {
    inicio,
    fim: new Date(inicio.getTime() + duracao * 60_000),
    titulo: TITULOS[(h >>> 12) % TITULOS.length] ?? 'Compromisso',
  }
}

export function criarAgendaSimulada(): AgendaExterna {
  return {
    modo: 'simulado',
    async listarBloqueios(agendaExternaId, de, ate) {
      const bloqueios: Bloqueio[] = []
      // Um dia a mais de cada lado cobre bloqueios que atravessam a fronteira do intervalo pedido.
      const datas = new Set<string>()
      for (let t = de.getTime() - MS_DIA; t <= ate.getTime() + MS_DIA; t += MS_DIA) {
        datas.add(utcParaLocal(new Date(t)).data)
      }
      for (const data of [...datas].sort()) {
        const b = bloqueioSimuladoDoDia(agendaExternaId, data)
        if (b && b.inicio < ate && b.fim > de) bloqueios.push(b)
      }
      return bloqueios
    },
  }
}
