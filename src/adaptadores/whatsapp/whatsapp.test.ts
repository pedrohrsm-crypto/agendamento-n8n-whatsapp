import { describe, expect, it, vi } from 'vitest'
import { lerConfig } from '../../lib/config'
import { criarWhatsAppCloud, IDIOMA_TEMPLATE, urlDeMensagens } from './cloud'
import { criarEnviadorWhatsApp } from './index'
import { criarWhatsAppSimulado } from './simulado'
import { ErroWhatsApp, type MensagemTemplate } from './tipos'

const TOKEN = 'token-secreto-de-teste-123'
const MENSAGEM: MensagemTemplate = {
  telefone: '+5511900000001',
  template: 'agendamento_confirmacao',
  parametros: ['Cliente Teste', 'Escova', 'Ana Ribeiro', 'quinta-feira, 10 de dezembro de 2026', '09:00', 'http://localhost:3000/reserva/abc'],
  texto: 'Olá, Cliente Teste!',
}

describe('WhatsApp simulado', () => {
  it('devolve um id externo simulado', async () => {
    const r = await criarWhatsAppSimulado().enviar(MENSAGEM)
    expect(r.idExterno).toMatch(/^simulado-/)
    expect(criarWhatsAppSimulado().modo).toBe('simulado')
  })

  it('telefone terminado em 0000 falha de propósito, e só ele', async () => {
    const enviador = criarWhatsAppSimulado()
    await expect(enviador.enviar({ ...MENSAGEM, telefone: '+5511900000000' })).rejects.toThrow(ErroWhatsApp)
    await expect(enviador.enviar({ ...MENSAGEM, telefone: '+5511900010000' })).rejects.toThrow(/0000/)
    await expect(enviador.enviar({ ...MENSAGEM, telefone: '+5511900000010' })).resolves.toBeDefined()
  })
})

describe('WhatsApp Cloud API (fetch simulado)', () => {
  it('POST em graph.facebook.com/v21.0/{id}/messages com template, token no cabeçalho e telefone sem "+"', async () => {
    const buscar = vi.fn().mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: 'wamid.ABC' }] }), { status: 200 }))
    const r = await criarWhatsAppCloud(TOKEN, '1234567890', buscar).enviar(MENSAGEM)
    expect(r).toEqual({ idExterno: 'wamid.ABC' })

    const [url, init] = buscar.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://graph.facebook.com/v21.0/1234567890/messages')
    expect(url).toBe(urlDeMensagens('1234567890'))
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(String(init.body))).toEqual({
      messaging_product: 'whatsapp',
      to: '5511900000001',
      type: 'template',
      template: {
        name: 'agendamento_confirmacao',
        language: { code: IDIOMA_TEMPLATE },
        components: [{ type: 'body', parameters: MENSAGEM.parametros.map((text) => ({ type: 'text', text })) }],
      },
    })
    expect(String(init.body)).not.toContain(TOKEN)
  })

  it('HTTP de erro, rede fora, timeout e resposta sem id viram ErroWhatsApp sem o token', async () => {
    const http = criarWhatsAppCloud(TOKEN, '1', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Invalid parameter' } }), { status: 400 })))
    await expect(http.enviar(MENSAGEM)).rejects.toThrow(/HTTP 400: Invalid parameter/)

    const rede = criarWhatsAppCloud(TOKEN, '1', vi.fn().mockRejectedValue(new Error(`falha com ${'rede'}`)))
    await expect(rede.enviar(MENSAGEM)).rejects.toThrow(ErroWhatsApp)

    const expirou = criarWhatsAppCloud(TOKEN, '1', vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')))
    await expect(expirou.enviar(MENSAGEM)).rejects.toThrow(/TimeoutError/)

    const semId = criarWhatsAppCloud(TOKEN, '1', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })))
    await expect(semId.enviar(MENSAGEM)).rejects.toThrow(/id da mensagem/)

    const naoJson = criarWhatsAppCloud(TOKEN, '1', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })))
    await expect(naoJson.enviar(MENSAGEM)).rejects.toThrow(/HTTP 502/)

    for (const adaptador of [http, rede, expirou, semId, naoJson]) {
      const erro = await adaptador.enviar(MENSAGEM).catch((e: unknown) => e)
      expect(String((erro as Error).message)).not.toContain(TOKEN)
    }
  })

  it('o token nunca aparece nos logs, nem mesmo se a rede devolver erro', async () => {
    const logs = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')].map((s) => s.mockImplementation(() => undefined))
    const adaptador = criarWhatsAppCloud(TOKEN, '1', vi.fn().mockRejectedValue(new Error('x')))
    await adaptador.enviar(MENSAGEM).catch(() => undefined)
    for (const s of logs) expect(JSON.stringify(s.mock.calls)).not.toContain(TOKEN)
    vi.restoreAllMocks()
  })
})

describe('criarEnviadorWhatsApp', () => {
  const base = { N8N_CHAVE_APP: 'chave-propria-de-teste' }

  it('sem chave usa o simulado; real sem o id do número também cai no simulado', () => {
    expect(criarEnviadorWhatsApp(lerConfig(base)).modo).toBe('simulado')
    expect(criarEnviadorWhatsApp(lerConfig({ ...base, WHATSAPP_MODO: 'real', WHATSAPP_TOKEN: TOKEN })).modo).toBe('simulado')
  })

  it('real com token e id do número usa a Cloud API', async () => {
    const buscar = vi.fn().mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 }))
    const config = lerConfig({ ...base, WHATSAPP_MODO: 'real', WHATSAPP_TOKEN: TOKEN, WHATSAPP_PHONE_NUMBER_ID: '999' })
    const enviador = criarEnviadorWhatsApp(config, buscar)
    expect(enviador.modo).toBe('real')
    await enviador.enviar(MENSAGEM)
    expect(String(buscar.mock.calls[0]?.[0])).toContain('/999/messages')
  })
})
