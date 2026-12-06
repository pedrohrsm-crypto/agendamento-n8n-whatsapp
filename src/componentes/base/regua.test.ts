import { describe, expect, it } from 'vitest'
import { horasDaRegua, ladoDoRotulo, minutosDoDia, posicaoAgora } from './regua'

describe('régua de horários', () => {
  it('converte HH:MM em minutos e recusa o que não é hora', () => {
    expect(minutosDoDia('00:00')).toBe(0)
    expect(minutosDoDia('14:35')).toBe(875)
    expect(minutosDoDia('24:00')).toBeNull()
    expect(minutosDoDia('9:00')).toBeNull()
    expect(minutosDoDia('abc')).toBeNull()
  })

  it('posiciona o "agora" em porcentagem da faixa', () => {
    expect(posicaoAgora(8, 20, '08:00')).toBe(0)
    expect(posicaoAgora(8, 20, '14:00')).toBe(50)
    expect(posicaoAgora(8, 20, '20:00')).toBe(100)
    expect(posicaoAgora(8, 20, '11:00')).toBeCloseTo(25, 10)
  })

  it('fora da faixa, sem hora ou com faixa inválida, não há marca', () => {
    expect(posicaoAgora(8, 20, '07:59')).toBeNull()
    expect(posicaoAgora(8, 20, '20:01')).toBeNull()
    expect(posicaoAgora(8, 20, null)).toBeNull()
    expect(posicaoAgora(8, 20, undefined)).toBeNull()
    expect(posicaoAgora(8, 20, 'xx:yy')).toBeNull()
    expect(posicaoAgora(20, 8, '10:00')).toBeNull()
  })

  it('lista as horas inteiras da faixa, inclusive as pontas', () => {
    expect(horasDaRegua(8, 12)).toEqual([8, 9, 10, 11, 12])
    expect(horasDaRegua(8, 12, 2)).toEqual([8, 10, 12])
  })

  it('o rótulo do "agora" cresce para dentro da régua: nunca estoura a borda direita nem a esquerda', () => {
    expect(ladoDoRotulo(0)).toBe('direita')
    expect(ladoDoRotulo(50)).toBe('direita')
    expect(ladoDoRotulo(50.1)).toBe('esquerda')
    expect(ladoDoRotulo(100)).toBe('esquerda')
  })
})
