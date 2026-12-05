import { describe, expect, it } from 'vitest'
import { validarDataLocal, validarInstante, validarNovoAgendamento, validarReagendamento, validarTelefone } from './validacao'

describe('validação de entrada', () => {
  it('telefone E.164, aceitando espaços e traços', () => {
    expect(validarTelefone('+5511900000001')).toBe('+5511900000001')
    expect(validarTelefone('+55 (11) 90000-0001')).toBe('+5511900000001')
    expect(validarTelefone('11900000001')).toBeNull()
    expect(validarTelefone('+0123456789012')).toBeNull()
    expect(validarTelefone(5511900000001)).toBeNull()
  })

  it('data local precisa existir no calendário', () => {
    expect(validarDataLocal('2026-12-10')).toBe('2026-12-10')
    expect(validarDataLocal('2026-02-30')).toBeNull()
    expect(validarDataLocal('10/12/2026')).toBeNull()
    expect(validarDataLocal(null)).toBeNull()
  })

  it('instante exige fuso explícito', () => {
    expect(validarInstante('2026-12-10T12:00:00.000Z')?.toISOString()).toBe('2026-12-10T12:00:00.000Z')
    expect(validarInstante('2026-12-10T09:00:00-03:00')?.toISOString()).toBe('2026-12-10T12:00:00.000Z')
    expect(validarInstante('2026-12-10T09:00:00')).toBeNull()
    expect(validarInstante('amanhã')).toBeNull()
  })

  it('novo agendamento válido e inválido (todos os campos com erro)', () => {
    const ok = validarNovoAgendamento({
      profissionalId: 'ana-ribeiro',
      servicoId: 'escova',
      inicio: '2026-12-10T12:00:00.000Z',
      clienteNome: '  Cliente Teste ',
      clienteTelefone: '+5511900000001',
    })
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.valor.clienteNome).toBe('Cliente Teste')

    const ruim = validarNovoAgendamento({ clienteNome: 'A' })
    expect(ruim.ok).toBe(false)
    if (!ruim.ok) expect(Object.keys(ruim.erros).sort()).toEqual(['clienteNome', 'clienteTelefone', 'inicio', 'profissionalId', 'servicoId'])
    expect(validarNovoAgendamento('texto').ok).toBe(false)
    expect(validarNovoAgendamento([]).ok).toBe(false)
  })

  it('reagendamento exige início válido', () => {
    expect(validarReagendamento({ inicio: '2026-12-10T12:00:00Z' }).ok).toBe(true)
    expect(validarReagendamento({}).ok).toBe(false)
    expect(validarReagendamento(null).ok).toBe(false)
  })
})
