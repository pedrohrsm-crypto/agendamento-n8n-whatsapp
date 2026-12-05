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

  it('nome curto só vale como palavra inteira: não altera "Mariana" nem o profissional "Ana Ribeiro"', () => {
    const t = 'Olá, Ana! Seu horário de Corte feminino com Ana Ribeiro está confirmado. Mariana também vem. Link: /reserva/abc'
    const saida = ocultarDadosNoTexto(t, 'Ana')
    expect(saida).toBe('Olá, A***! Seu horário de Corte feminino com Ana Ribeiro está confirmado. Mariana também vem. Link: /reserva/••••')
  })

  it('sobrenome igual ao de um profissional também não o altera', () => {
    expect(ocultarDadosNoTexto('Olá, Ribeiro! Corte com Ana Ribeiro.', 'Ribeiro')).toBe('Olá, R***! Corte com Ana Ribeiro.')
  })

  it('caracteres especiais no nome não quebram a troca', () => {
    expect(ocultarDadosNoTexto('Olá, A.(B)+! Fim.', 'A.(B)+')).toBe('Olá, A.(B)+! Fim.'.replace('A.(B)+', 'A***'))
  })

  it('nome vazio não quebra nem apaga o texto', () => {
    expect(ocultarDadosNoTexto('Olá!', '')).toBe('Olá!')
  })
})
