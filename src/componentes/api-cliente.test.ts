import { afterEach, describe, expect, it, vi } from 'vitest'
import { postarJson } from './api-cliente'

afterEach(() => vi.unstubAllGlobals())

function respostaFalsa(status: number, corpo: unknown): void {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json(corpo, { status }))))
}

describe('postarJson: formatos de erro', () => {
  it('erro da API pública: { erro: "codigo", mensagem }', async () => {
    respostaFalsa(409, { erro: 'conflito', mensagem: 'Horário ocupado.' })
    expect(await postarJson('/x')).toEqual({ ok: false, erro: { status: 409, codigo: 'conflito', mensagem: 'Horário ocupado.', erros: undefined } })
  })

  it('erro da demonstração: { erro: { codigo, mensagem } } mostra a mensagem do servidor', async () => {
    respostaFalsa(403, { erro: { codigo: 'demo_somente_leitura', mensagem: 'Demonstração somente leitura: rode localmente para reservar.' } })
    expect(await postarJson('/x')).toEqual({
      ok: false,
      erro: { status: 403, codigo: 'demo_somente_leitura', mensagem: 'Demonstração somente leitura: rode localmente para reservar.', erros: undefined },
    })
  })

  it('corpo sem o formato esperado cai na mensagem genérica', async () => {
    respostaFalsa(500, { erro: 42 })
    expect(await postarJson('/x')).toMatchObject({ ok: false, erro: { status: 500, codigo: 'desconhecido', mensagem: 'Algo deu errado. Tente de novo em instantes.' } })
  })
})
