import { describe, expect, it } from 'vitest'
import {
  formatarData,
  formatarDataExtenso,
  formatarDataHora,
  formatarHora,
  janelaDoDiaLocal,
  localParaUtc,
  paraIsoUtc,
  utcParaLocal,
} from './tempo'

describe('localParaUtc', () => {
  it('converte hora de São Paulo (UTC-3) para UTC', () => {
    expect(localParaUtc('2026-12-10', '09:00').toISOString()).toBe('2026-12-10T12:00:00.000Z')
  })

  it('vira o dia em UTC quando a hora local é à noite', () => {
    expect(localParaUtc('2026-12-10', '22:30').toISOString()).toBe('2026-12-11T01:30:00.000Z')
  })

  it('rejeita formato inválido', () => {
    expect(() => localParaUtc('10/12/2026', '09:00')).toThrow(/inválida/)
    expect(() => localParaUtc('2026-12-10', '9h')).toThrow(/inválida/)
  })

  it('rejeita data que não existe no calendário', () => {
    expect(() => localParaUtc('2026-02-30', '09:00')).toThrow(/inexistente/)
  })
})

describe('utcParaLocal', () => {
  it('devolve data, hora e dia da semana locais', () => {
    expect(utcParaLocal('2026-12-10T12:00:00.000Z')).toEqual({ data: '2026-12-10', hora: '09:00', diaSemana: 4 })
  })

  it('usa o dia local, não o dia UTC, depois da meia-noite UTC', () => {
    // 01:30 UTC de sexta ainda é quinta à noite em São Paulo.
    expect(utcParaLocal(new Date('2026-12-11T01:30:00.000Z'))).toEqual({
      data: '2026-12-10',
      hora: '22:30',
      diaSemana: 4,
    })
  })

  it('domingo é 0', () => {
    expect(utcParaLocal('2026-12-13T15:00:00.000Z').diaSemana).toBe(0)
  })

  it('rejeita data inválida', () => {
    expect(() => utcParaLocal('não é data')).toThrow(/inválida/)
  })

  it('ida e volta preserva o instante', () => {
    for (const [data, hora] of [
      ['2026-01-01', '00:00'],
      ['2026-06-15', '12:15'],
      ['2026-12-31', '23:45'],
    ] as const) {
      const local = utcParaLocal(localParaUtc(data, hora))
      expect([local.data, local.hora]).toEqual([data, hora])
    }
  })
})

describe('formatação pt-BR', () => {
  const instante = '2026-12-10T12:00:00.000Z'

  it('formata data, hora e data com hora no fuso de exibição', () => {
    expect(formatarData(instante)).toBe('10/12/2026')
    expect(formatarHora(instante)).toBe('09:00')
    expect(formatarDataHora(instante)).toBe('10/12/2026 09:00')
  })

  it('formata a data por extenso em português do Brasil', () => {
    expect(formatarDataExtenso(instante)).toBe('quinta-feira, 10 de dezembro de 2026')
  })

  it('paraIsoUtc devolve ISO 8601 em UTC', () => {
    expect(paraIsoUtc(new Date('2026-12-10T09:00:00-03:00'))).toBe(instante)
  })
})

describe('janelaDoDiaLocal', () => {
  it('vai da meia-noite local do dia à meia-noite local do dia seguinte', () => {
    const { de, ate } = janelaDoDiaLocal('2026-12-10')
    expect(de.toISOString()).toBe('2026-12-10T03:00:00.000Z')
    expect(ate.toISOString()).toBe('2026-12-11T03:00:00.000Z')
  })

  it('o fim vem do início do dia seguinte, também na virada de mês e de ano', () => {
    expect(janelaDoDiaLocal('2026-12-31').ate.toISOString()).toBe(localParaUtc('2027-01-01', '00:00').toISOString())
    expect(janelaDoDiaLocal('2026-02-28').ate.toISOString()).toBe(localParaUtc('2026-03-01', '00:00').toISOString())
  })

  it('em dia de 25 h (fim do horário de verão, 17/02/2018) a janela cobre o dia inteiro, não só 24 h', () => {
    const { de, ate } = janelaDoDiaLocal('2018-02-17')
    expect((ate.getTime() - de.getTime()) / 3_600_000).toBe(25)
    expect(ate.toISOString()).toBe(localParaUtc('2018-02-18', '00:00').toISOString())
  })

  it('data inválida lança erro em vez de devolver janela', () => {
    expect(() => janelaDoDiaLocal('10/12/2026')).toThrow()
  })
})
