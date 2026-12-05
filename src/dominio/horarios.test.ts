import { describe, expect, it } from 'vitest'
import { localParaUtc, utcParaLocal } from '../lib/tempo'
import {
  avaliarInicio,
  calcularHorariosLivres,
  ocupacaoDeAgendamento,
  ocupacaoDeBloqueio,
  type EntradaHorarios,
  type Ocupacao,
} from './horarios'

// 2026-12-10 é quinta-feira. Fuso de São Paulo = UTC-3 (sem horário de verão).
const DATA = '2026-12-10'
const AGORA_CEDO = localParaUtc('2026-12-01', '08:00')

function local(hora: string, data = DATA): Date {
  return localParaUtc(data, hora)
}
function horas(lista: Date[]): string[] {
  return lista.map((d) => utcParaLocal(d).hora)
}
function entrada(parcial: Partial<EntradaHorarios> = {}): EntradaHorarios {
  return {
    data: DATA,
    expediente: { inicio: '09:00', fim: '12:00' },
    servico: { duracaoMin: 60, intervaloMin: 0, antecedenciaMin: 0 },
    ocupacoes: [],
    agora: AGORA_CEDO,
    ...parcial,
  }
}

describe('calcularHorariosLivres', () => {
  it('gera a grade de 15 em 15 min e só inclui o que termina até o fim do expediente', () => {
    expect(horas(calcularHorariosLivres(entrada()))).toEqual([
      '09:00', '09:15', '09:30', '09:45', '10:00', '10:15', '10:30', '10:45', '11:00',
    ])
  })

  it('duração que não cabe no fim do expediente: o último início é fim − duração', () => {
    const lista = horas(calcularHorariosLivres(entrada({ servico: { duracaoMin: 50, intervaloMin: 0, antecedenciaMin: 0 } })))
    expect(lista.at(-1)).toBe('11:00') // 11:00 + 50 min = 11:50 cabe; 11:15 + 50 = 12:05 não cabe
    expect(lista).not.toContain('11:15')
  })

  it('serviço mais longo que o expediente não tem horário', () => {
    const e = entrada({ servico: { duracaoMin: 240, intervaloMin: 0, antecedenciaMin: 0 } })
    expect(calcularHorariosLivres(e)).toEqual([])
  })

  it('o intervalo conta depois de um agendamento existente', () => {
    // Existente 09:00–10:00 com folga de 15 min → ocupado até 10:15.
    const existente = ocupacaoDeAgendamento(local('09:00'), local('10:00'), 15)
    const lista = horas(calcularHorariosLivres(entrada({ ocupacoes: [existente] })))
    expect(lista[0]).toBe('10:15')
    expect(lista).not.toContain('10:00')
  })

  it('o intervalo do serviço novo também precisa caber antes do próximo agendamento', () => {
    // Novo serviço: 30 min + 15 de folga. Existente às 10:00 → o novo precisa terminar (com folga) até 10:00.
    const existente = ocupacaoDeAgendamento(local('10:00'), local('11:00'), 0)
    const e = entrada({ servico: { duracaoMin: 30, intervaloMin: 15, antecedenciaMin: 0 }, ocupacoes: [existente] })
    const lista = horas(calcularHorariosLivres(e))
    expect(lista).toContain('09:15') // 09:15–09:45 + folga até 10:00: cabe
    expect(lista).not.toContain('09:30') // 09:30–10:00 + folga invade o existente
  })

  it('respeita a antecedência mínima a partir de "agora"', () => {
    const agora = local('09:30')
    const e = entrada({ agora, servico: { duracaoMin: 30, intervaloMin: 0, antecedenciaMin: 60 } })
    // Primeiro início permitido: 10:30 (09:30 + 60 min).
    expect(horas(calcularHorariosLivres(e))[0]).toBe('10:30')
  })

  it('antecedência exata é permitida (limite inclusivo)', () => {
    const e = entrada({ agora: local('08:00'), servico: { duracaoMin: 30, intervaloMin: 0, antecedenciaMin: 60 } })
    expect(horas(calcularHorariosLivres(e))[0]).toBe('09:00')
  })

  it('bloqueio externo tira os horários que o cruzam', () => {
    const bloqueio = ocupacaoDeBloqueio(local('10:00'), local('11:00'))
    const lista = horas(calcularHorariosLivres(entrada({ ocupacoes: [bloqueio] })))
    // 09:00–10:00 encosta no bloqueio sem cruzar; 11:00–12:00 começa quando ele termina.
    expect(lista).toEqual(['09:00', '11:00'])
  })

  it('dia sem expediente não tem horário', () => {
    expect(calcularHorariosLivres(entrada({ expediente: null }))).toEqual([])
  })

  it('dia todo ocupado não tem horário', () => {
    const tudo = ocupacaoDeBloqueio(local('00:00'), local('23:59'))
    expect(calcularHorariosLivres(entrada({ ocupacoes: [tudo] }))).toEqual([])
  })

  it('o expediente é lido na hora local, não em UTC', () => {
    const primeiro = calcularHorariosLivres(entrada())[0]
    expect(primeiro?.toISOString()).toBe('2026-12-10T12:00:00.000Z')
  })

  it('um dia cheio (expediente de 12 h, grade de 15 min, 60 ocupações) calcula em menos de 50 ms', () => {
    const ocupacoes: Ocupacao[] = []
    for (let i = 0; i < 60; i += 1) {
      const inicio = new Date(local('08:00').getTime() + i * 12 * 60_000)
      ocupacoes.push(ocupacaoDeAgendamento(inicio, new Date(inicio.getTime() + 10 * 60_000), 2))
    }
    const e = entrada({
      expediente: { inicio: '08:00', fim: '20:00' },
      servico: { duracaoMin: 30, intervaloMin: 10, antecedenciaMin: 0 },
      ocupacoes,
    })
    calcularHorariosLivres(e) // aquece o formatador de datas
    const t0 = performance.now()
    calcularHorariosLivres(e)
    const ms = performance.now() - t0
    expect(ms).toBeLessThan(50)
  })
})

describe('avaliarInicio', () => {
  const base = entrada()

  it('livre quando cabe', () => {
    expect(avaliarInicio(local('09:00'), base)).toEqual({ livre: true })
  })
  it('fora da grade', () => {
    expect(avaliarInicio(local('09:10'), base)).toEqual({ livre: false, motivo: 'fora_da_grade' })
  })
  it('antes do expediente conta como fora da grade', () => {
    expect(avaliarInicio(local('08:45'), base)).toEqual({ livre: false, motivo: 'fora_da_grade' })
  })
  it('não cabe no fim do expediente', () => {
    expect(avaliarInicio(local('11:15'), base)).toEqual({ livre: false, motivo: 'fora_do_expediente' })
  })
  it('antecedência insuficiente', () => {
    const e = { ...base, agora: local('08:30'), servico: { duracaoMin: 60, intervaloMin: 0, antecedenciaMin: 60 } }
    expect(avaliarInicio(local('09:00'), e)).toEqual({ livre: false, motivo: 'antecedencia' })
  })
  it('conflito com ocupação', () => {
    const e = { ...base, ocupacoes: [ocupacaoDeBloqueio(local('09:30'), local('10:00'))] }
    expect(avaliarInicio(local('09:00'), e)).toEqual({ livre: false, motivo: 'conflito' })
  })
  it('dia sem expediente', () => {
    expect(avaliarInicio(local('09:00'), { ...base, expediente: null })).toEqual({ livre: false, motivo: 'sem_expediente' })
  })
  it('concorda com calcularHorariosLivres em todos os inícios da grade', () => {
    const e = entrada({ ocupacoes: [ocupacaoDeBloqueio(local('10:00'), local('10:30'))] })
    const livres = new Set(calcularHorariosLivres(e).map((d) => d.getTime()))
    for (let min = 0; min < 24 * 60; min += 15) {
      const inicio = new Date(local('00:00').getTime() + min * 60_000)
      expect(avaliarInicio(inicio, e).livre).toBe(livres.has(inicio.getTime()))
    }
  })
})
