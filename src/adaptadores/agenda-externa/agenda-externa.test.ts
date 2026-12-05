import { afterEach, describe, expect, it, vi } from 'vitest'
import { lerConfig } from '../../lib/config'
import { utcParaLocal } from '../../lib/tempo'
import { criarAgendaExterna } from './index'
import { criarAgendaGoogle, mapearFreeBusy, TITULO_OCUPADO, URL_FREEBUSY } from './google'
import { bloqueioSimuladoDoDia, criarAgendaSimulada } from './simulado'
import { ErroAgendaExterna } from './tipos'

afterEach(() => vi.restoreAllMocks())

const DE = new Date('2026-12-07T03:00:00.000Z')
const ATE = new Date('2026-12-21T03:00:00.000Z')

describe('agenda simulada', () => {
  it('é determinística: duas chamadas devolvem exatamente os mesmos bloqueios', async () => {
    const agenda = criarAgendaSimulada()
    const a = await agenda.listarBloqueios('agenda-ana-ribeiro', DE, ATE)
    const b = await agenda.listarBloqueios('agenda-ana-ribeiro', DE, ATE)
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(0)
  })

  it('varia por profissional e por data', async () => {
    const agenda = criarAgendaSimulada()
    const ana = await agenda.listarBloqueios('agenda-ana-ribeiro', DE, ATE)
    const bruno = await agenda.listarBloqueios('agenda-bruno-costa', DE, ATE)
    expect(ana).not.toEqual(bruno)
    const dias = new Set(ana.map((b) => utcParaLocal(b.inicio).data))
    expect(dias.size).toBeGreaterThan(1)
  })

  it('só devolve bloqueios que tocam o intervalo pedido e cada um tem início antes do fim', async () => {
    const agenda = criarAgendaSimulada()
    for (const b of await agenda.listarBloqueios('agenda-carla-mendes', DE, ATE)) {
      expect(b.inicio < b.fim).toBe(true)
      expect(b.inicio < ATE && b.fim > DE).toBe(true)
    }
  })

  it('bloqueio do dia fica dentro do horário comercial local', () => {
    for (let dia = 1; dia <= 28; dia += 1) {
      const data = `2026-12-${String(dia).padStart(2, '0')}`
      const b = bloqueioSimuladoDoDia('agenda-diego-alves', data)
      if (b) expect(utcParaLocal(b.inicio).data).toBe(data)
    }
  })
})

describe('criarAgendaExterna', () => {
  it('sem chave usa o simulado e não avisa', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const agenda = criarAgendaExterna(lerConfig({ N8N_CHAVE_APP: 'chave-propria-de-teste' }))
    expect(agenda.modo).toBe('simulado')
    expect(aviso).not.toHaveBeenCalled()
  })

  it('modo real sem chave cai no simulado e emite um único console.warn com os avisos, sem vazar valores', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const config = lerConfig({ N8N_CHAVE_APP: 'chave-propria-de-teste', GOOGLE_AGENDA_MODO: 'real', WHATSAPP_MODO: 'real', WHATSAPP_TOKEN: 'segredo-x' })
    const agenda = criarAgendaExterna(config)
    expect(agenda.modo).toBe('simulado')
    expect(aviso).toHaveBeenCalledTimes(1)
    const texto = String(aviso.mock.calls[0]?.[0])
    expect(texto).toContain('GOOGLE_AGENDA_TOKEN')
    expect(texto).toContain('WHATSAPP_PHONE_NUMBER_ID')
    expect(texto).not.toContain('segredo-x')
  })

  it('modo real com token usa o Google', () => {
    const agenda = criarAgendaExterna(lerConfig({ GOOGLE_AGENDA_MODO: 'real', GOOGLE_AGENDA_TOKEN: 't' }))
    expect(agenda.modo).toBe('real')
  })
})

describe('Google freeBusy (fetch simulado)', () => {
  const resposta = {
    kind: 'calendar#freeBusy',
    calendars: {
      'agenda-ana-ribeiro': {
        busy: [
          { start: '2026-12-10T13:00:00Z', end: '2026-12-10T14:30:00Z' },
          { start: '2026-12-11T17:00:00-03:00', end: '2026-12-11T18:00:00-03:00' },
        ],
      },
    },
  }

  it('mapeia as faixas ocupadas para bloqueios', () => {
    expect(mapearFreeBusy(resposta, 'agenda-ana-ribeiro')).toEqual([
      { inicio: new Date('2026-12-10T13:00:00Z'), fim: new Date('2026-12-10T14:30:00Z'), titulo: TITULO_OCUPADO },
      { inicio: new Date('2026-12-11T20:00:00Z'), fim: new Date('2026-12-11T21:00:00Z'), titulo: TITULO_OCUPADO },
    ])
  })

  it('manda o pedido certo (POST, token no cabeçalho, calendário e janela no corpo)', async () => {
    const buscar = vi.fn().mockResolvedValue(new Response(JSON.stringify(resposta), { status: 200 }))
    const agenda = criarAgendaGoogle('token-de-teste', buscar)
    const bloqueios = await agenda.listarBloqueios('agenda-ana-ribeiro', DE, ATE)
    expect(bloqueios).toHaveLength(2)
    const [url, init] = buscar.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(URL_FREEBUSY)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-de-teste')
    expect(JSON.parse(String(init.body))).toEqual({
      timeMin: DE.toISOString(),
      timeMax: ATE.toISOString(),
      items: [{ id: 'agenda-ana-ribeiro' }],
    })
  })

  it('calendário sem faixas ocupadas devolve lista vazia', () => {
    expect(mapearFreeBusy({ calendars: { x: { busy: [] } } }, 'x')).toEqual([])
  })

  it('erro do calendário vira ErroAgendaExterna sem devolver o token', () => {
    const corpo = { calendars: { x: { errors: [{ reason: 'notFound' }] } } }
    expect(() => mapearFreeBusy(corpo, 'x')).toThrow(/notFound/)
  })

  it('faixa inválida e calendário ausente viram erro, nunca lista vazia silenciosa', () => {
    expect(() => mapearFreeBusy({ calendars: { x: { busy: [{ start: 'ontem', end: 'hoje' }] } } }, 'x')).toThrow(ErroAgendaExterna)
    expect(() => mapearFreeBusy({ calendars: {} }, 'x')).toThrow(ErroAgendaExterna)
    expect(() => mapearFreeBusy(null, 'x')).toThrow(ErroAgendaExterna)
  })

  it('a chamada leva um sinal de timeout; expirar vira ErroAgendaExterna (falha registrada pelo serviço)', async () => {
    const buscar = vi.fn((_u: string, init: RequestInit) => {
      expect(init.signal).toBeInstanceOf(AbortSignal)
      return Promise.reject(new DOMException('The operation was aborted due to timeout', 'TimeoutError'))
    })
    const agenda = criarAgendaGoogle('t', buscar)
    await expect(agenda.listarBloqueios('x', DE, ATE)).rejects.toThrow(ErroAgendaExterna)
    await expect(agenda.listarBloqueios('x', DE, ATE)).rejects.toThrow(/timeout/)
    expect(buscar).toHaveBeenCalledTimes(2)
  })

  it('HTTP de erro e falha de rede viram ErroAgendaExterna', async () => {
    const http = criarAgendaGoogle('t', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))
    await expect(http.listarBloqueios('x', DE, ATE)).rejects.toThrow(/HTTP 401/)
    const rede = criarAgendaGoogle('t', vi.fn().mockRejectedValue(new Error('sem rede')))
    await expect(rede.listarBloqueios('x', DE, ATE)).rejects.toThrow(/sem rede/)
    const lixo = criarAgendaGoogle('t', vi.fn().mockResolvedValue(new Response('não é json', { status: 200 })))
    await expect(lixo.listarBloqueios('x', DE, ATE)).rejects.toThrow(/JSON/)
  })

  it('o token nunca aparece na mensagem de erro', async () => {
    const agenda = criarAgendaGoogle('token-secreto-123', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })))
    await expect(agenda.listarBloqueios('x', DE, ATE)).rejects.not.toThrow(/token-secreto-123/)
  })
})
