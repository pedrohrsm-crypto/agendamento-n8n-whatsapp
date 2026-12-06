import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgendaExterna } from '../adaptadores/agenda-externa'
import { abrirBanco, type Banco } from '../db/conexao'
import { semear } from '../db/seed'
import { localParaUtc } from '../lib/tempo'
import { cancelar, reagendar, reservar, type Contexto } from './agendamentos'
import { caminhoDoEvento, despacharPendentes, MAX_TENTATIVAS } from './eventos'

const AGORA = localParaUtc('2026-12-01', '08:00')
const URL = 'http://n8n.teste/webhook'
const abertos: Banco[] = []
afterEach(() => {
  while (abertos.length) abertos.pop()?.close()
  vi.restoreAllMocks()
})

const agenda: AgendaExterna = { modo: 'simulado', listarBloqueios: () => Promise.resolve([]) }
function novoCtx(): Contexto {
  const banco = abrirBanco(':memory:')
  abertos.push(banco)
  semear(banco)
  return { banco, agenda, agora: () => AGORA }
}
async function reservarEm(ctx: Contexto, hora: string): Promise<string> {
  const r = await reservar(ctx, {
    profissionalId: 'ana-ribeiro',
    servicoId: 'escova',
    inicio: localParaUtc('2026-12-10', hora),
    clienteNome: 'Cliente Teste',
    clienteTelefone: '+5511900000001',
  })
  if (!r.ok) throw new Error(`reserva falhou: ${r.codigo}`)
  return r.valor.token
}
function evento(ctx: Contexto, id: number) {
  return ctx.banco
    .prepare<[number], { entregue_em: string | null; tentativas: number; ultimo_erro: string | null }>('SELECT entregue_em, tentativas, ultimo_erro FROM eventos_saida WHERE id = ?')
    .get(id)
}
function contar(ctx: Contexto, tabela: string, onde = '1=1'): number {
  return ctx.banco.prepare<[], { n: number }>(`SELECT count(*) AS n FROM ${tabela} WHERE ${onde}`).get()?.n ?? -1
}
const ok = () => Promise.resolve(new Response('{}', { status: 200 }))

describe('despacharPendentes', () => {
  it('caminho do webhook por tipo: criado → agendamento-criado; reagendado e cancelado → agendamento-alterado', () => {
    expect(caminhoDoEvento('agendamento.criado')).toBe('agendamento-criado')
    expect(caminhoDoEvento('agendamento.reagendado')).toBe('agendamento-alterado')
    expect(caminhoDoEvento('agendamento.cancelado')).toBe('agendamento-alterado')
  })

  it('N8N_WEBHOOK_URL vazio deixa o evento pendente, sem chamada, sem erro e sem falha registrada', async () => {
    const ctx = novoCtx()
    await reservarEm(ctx, '09:00')
    const buscar = vi.fn(ok)
    const r = await despacharPendentes(ctx.banco, { urlWebhook: null, buscar })
    expect(r).toEqual({ entregues: 0, falhas: 0, semDestino: 1 })
    expect(buscar).not.toHaveBeenCalled()
    expect(evento(ctx, 1)).toEqual({ entregue_em: null, tentativas: 0, ultimo_erro: null })
    expect(contar(ctx, 'falhas')).toBe(0)
  })

  it('2xx marca entregue_em; o corpo é o payload { tipo, agendamentoId, ocorridoEm } e a URL é a do evento', async () => {
    const ctx = novoCtx()
    const token = await reservarEm(ctx, '09:00')
    await reagendar(ctx, token, localParaUtc('2026-12-10', '10:00'))
    cancelar(ctx, token)
    const buscar = vi.fn<(u: string, i: RequestInit) => Promise<Response>>(ok)
    const r = await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar, agora: () => AGORA })
    expect(r).toEqual({ entregues: 3, falhas: 0, semDestino: 0 })
    expect(buscar.mock.calls.map((c) => c[0])).toEqual([`${URL}/agendamento-criado`, `${URL}/agendamento-alterado`, `${URL}/agendamento-alterado`])
    const [, init] = buscar.mock.calls[0] as [string, RequestInit]
    expect(init.method).toBe('POST')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(String(init.body))).toEqual({ tipo: 'agendamento.criado', agendamentoId: 1, ocorridoEm: AGORA.toISOString() })
    expect(evento(ctx, 1)?.entregue_em).toBe(AGORA.toISOString())
    expect(contar(ctx, 'eventos_saida', 'entregue_em IS NULL')).toBe(0)
  })

  it('não reenvia o que já foi entregue', async () => {
    const ctx = novoCtx()
    await reservarEm(ctx, '09:00')
    const buscar = vi.fn(ok)
    await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar })
    await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar })
    expect(buscar).toHaveBeenCalledTimes(1)
  })

  it('HTTP de erro soma tentativas, grava ultimo_erro e registra falha de origem app; o evento segue pendente', async () => {
    const ctx = novoCtx()
    await reservarEm(ctx, '09:00')
    const r = await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar: () => Promise.resolve(new Response('', { status: 500 })), agora: () => AGORA })
    expect(r).toEqual({ entregues: 0, falhas: 1, semDestino: 0 })
    expect(evento(ctx, 1)).toMatchObject({ entregue_em: null, tentativas: 1, ultimo_erro: expect.stringContaining('HTTP 500') as string })
    const falha = ctx.banco.prepare<[], { origem: string; fluxo: string; mensagem: string; detalhe: string }>('SELECT * FROM falhas').get()
    expect(falha).toMatchObject({ origem: 'app', fluxo: 'despacho-eventos' })
    expect(JSON.parse(falha?.detalhe ?? '{}')).toMatchObject({ eventoId: 1, tipo: 'agendamento.criado', tentativas: 1 })
  })

  it('rede fora e timeout também viram tentativa + falha, e a próxima rodada entrega', async () => {
    const ctx = novoCtx()
    await reservarEm(ctx, '09:00')
    const fora = vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError'))
    await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar: fora })
    expect(evento(ctx, 1)).toMatchObject({ tentativas: 1, ultimo_erro: expect.stringContaining('timeout') as string })
    const r = await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar: ok, agora: () => AGORA })
    expect(r.entregues).toBe(1)
    expect(evento(ctx, 1)).toEqual({ entregue_em: AGORA.toISOString(), tentativas: 1, ultimo_erro: null })
    expect(contar(ctx, 'falhas', "origem = 'app'")).toBe(1)
  })

  it('evento que falhou segura os seguintes do mesmo agendamento (ordem preservada)', async () => {
    const ctx = novoCtx()
    const token = await reservarEm(ctx, '09:00')
    cancelar(ctx, token)
    const buscar = vi.fn().mockRejectedValue(new Error('n8n fora'))
    const r = await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar })
    expect(buscar).toHaveBeenCalledTimes(1)
    expect(r.falhas).toBe(1)
    expect(evento(ctx, 2)?.tentativas).toBe(0)
  })

  it(`depois de ${MAX_TENTATIVAS} tentativas o evento não é reenviado sozinho e continua visível como pendente`, async () => {
    const ctx = novoCtx()
    await reservarEm(ctx, '09:00')
    ctx.banco.prepare('UPDATE eventos_saida SET tentativas = ?').run(MAX_TENTATIVAS)
    const buscar = vi.fn(ok)
    const r = await despacharPendentes(ctx.banco, { urlWebhook: URL, buscar })
    expect(buscar).not.toHaveBeenCalled()
    expect(r.entregues + r.falhas).toBe(0)
    expect(contar(ctx, 'eventos_saida', 'entregue_em IS NULL')).toBe(1)
  })
})

describe('dispararDespacho (sem bloquear a resposta)', () => {
  it('reservar devolve o resultado enquanto o webhook ainda não respondeu; depois a entrega marca entregue_em', async () => {
    vi.resetModules()
    vi.doMock('../lib/config', async (original) => {
      const real = await original<typeof import('../lib/config')>()
      return { ...real, obterConfig: () => ({ ...real.lerConfig({ N8N_CHAVE_APP: 'x' }), n8n: { urlWebhook: URL, chaveApp: 'x' } }) }
    })
    let liberar: () => void = () => undefined
    const chamadas: string[] = []
    vi.stubGlobal('fetch', (u: string) => {
      chamadas.push(u)
      return new Promise<Response>((resolve) => {
        liberar = () => resolve(new Response('{}', { status: 200 }))
      })
    })
    const { reservar: reservarNovo } = await import('./agendamentos')
    const banco = abrirBanco(':memory:')
    abertos.push(banco)
    semear(banco)
    const r = await reservarNovo({ banco, agenda, agora: () => AGORA }, {
      profissionalId: 'ana-ribeiro',
      servicoId: 'escova',
      inicio: localParaUtc('2026-12-10', '09:00'),
      clienteNome: 'Cliente Teste',
      clienteTelefone: '+5511900000001',
    })
    expect(r.ok).toBe(true) // voltou sem esperar o n8n
    await vi.waitFor(() => expect(chamadas).toEqual([`${URL}/agendamento-criado`]))
    expect(banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM eventos_saida WHERE entregue_em IS NULL').get()?.n).toBe(1)
    liberar()
    await vi.waitFor(() => expect(banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM eventos_saida WHERE entregue_em IS NOT NULL').get()?.n).toBe(1))
    vi.doUnmock('../lib/config')
    vi.unstubAllGlobals()
    vi.resetModules()
  })
})
