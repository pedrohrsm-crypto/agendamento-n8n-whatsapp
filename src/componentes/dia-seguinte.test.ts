import { describe, expect, it } from 'vitest'
import { diaSeguinte } from './dia-seguinte'

describe('diaSeguinte', () => {
  it('avança um dia dentro do mês', () => {
    expect(diaSeguinte('2026-12-06')).toBe('2026-12-07')
  })

  it('passa do fim do mês e do ano', () => {
    expect(diaSeguinte('2026-11-30')).toBe('2026-12-01')
    expect(diaSeguinte('2026-12-31')).toBe('2027-01-01')
  })

  it('respeita o 29 de fevereiro dos anos bissextos', () => {
    expect(diaSeguinte('2028-02-28')).toBe('2028-02-29')
    expect(diaSeguinte('2028-02-29')).toBe('2028-03-01')
    expect(diaSeguinte('2027-02-28')).toBe('2027-03-01')
  })

  it('devolve null para texto fora do formato ou data que não existe', () => {
    expect(diaSeguinte('')).toBeNull()
    expect(diaSeguinte('06/12/2026')).toBeNull()
    expect(diaSeguinte('2026-02-31')).toBeNull()
    expect(diaSeguinte('2026-13-01')).toBeNull()
  })
})
