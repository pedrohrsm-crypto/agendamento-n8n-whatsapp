import { describe, expect, it } from 'vitest'
import { mascararTelefone } from './telefone'

describe('mascararTelefone', () => {
  it('celular brasileiro: mostra país, DDD, o 9 e os 4 últimos dígitos', () => {
    expect(mascararTelefone('+5511900000001')).toBe('+55 11 9****-0001')
    expect(mascararTelefone('+5521987654321')).toBe('+55 21 9****-4321')
  })

  it('fixo brasileiro (10 dígitos nacionais): esconde o miolo', () => {
    expect(mascararTelefone('+551130001234')).toBe('+55 11 ****-1234')
  })

  it('número de outro país: só o prefixo e os 4 últimos dígitos', () => {
    expect(mascararTelefone('+14155550123')).toBe('+1 ****-0123')
  })

  it('nunca devolve o número inteiro, mesmo com espaços ou entrada fora do padrão', () => {
    expect(mascararTelefone('+55 11 90000-0001')).toBe('+55 11 9****-0001')
    const lixo = mascararTelefone('123')
    expect(lixo).not.toContain('123')
    expect(lixo).toBe('****')
  })
})
