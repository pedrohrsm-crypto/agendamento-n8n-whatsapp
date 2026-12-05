import { describe, expect, it } from 'vitest'
import { mascararNome, ocultarDadosNoTexto } from './privacidade'

describe('mascararNome', () => {
  it('primeiro nome e inicial do último sobrenome', () => {
    expect(mascararNome('Cliente Demonstração')).toBe('Cliente D.')
    expect(mascararNome('  maria   da  silva ')).toBe('maria S.')
  })

  it('nome único não aparece inteiro: só a inicial', () => {
    expect(mascararNome('Maria')).toBe('M***')
  })

  it('vazio vira ***', () => {
    expect(mascararNome('   ')).toBe('***')
  })
})

describe('ocultarDadosNoTexto', () => {
  const token = 'lfQVY77WBpSEDjOY6oUzLCEvfMDfGH42ZhhMnm0MKns'
  const texto = `Olá, Cliente Demonstração! Seu horário está confirmado. Para ver, reagendar ou cancelar: http://localhost:3000/reserva/${token}`

  it('troca o nome pelo nome mascarado e o token por /reserva/••••', () => {
    const saida = ocultarDadosNoTexto(texto, 'Cliente Demonstração')
    expect(saida).toBe('Olá, Cliente D.! Seu horário está confirmado. Para ver, reagendar ou cancelar: http://localhost:3000/reserva/••••')
    expect(saida).not.toContain(token)
    expect(saida).not.toContain('Demonstração')
  })

  it('troca todas as ocorrências e qualquer token com - e _', () => {
    const saida = ocultarDadosNoTexto('Ana Lima e Ana Lima: /reserva/a-b_C9 e /reserva/zzz', 'Ana Lima')
    expect(saida).toBe('Ana L. e Ana L.: /reserva/•••• e /reserva/••••')
  })

  it('nome vazio não quebra nem apaga o texto', () => {
    expect(ocultarDadosNoTexto('Olá!', '')).toBe('Olá!')
  })
})
