// Integração: as rotas são chamadas como o n8n as chamaria (cabeçalho x-chave-n8n), contra um banco de arquivo
// recriado a cada teste. O ciclo completo (reserva → webhook → mensagem) usa um "n8n" que é um fetch simulado.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const CHAVE = 'chave-de-teste-do-n8n'
const WEBHOOK = 'http://n8n.teste/webhook'
let pasta = ''

type Handler = (r: Request) => Response | Promise<Response>
interface Rotas {
  mensagens: { POST: Handler }
  lembretes: { GET: Handler }
  falhas: { POST: Handler }
  reservar: { POST: Handler }
  horarios: { GET: (r: NextRequest) => Response | Promise<Response> }
  reagendar: { POST: (r: Request, c: { params: Promise<{ token: string }> }) => Response | Promise<Response> }
  cancelar: { POST: (r: Request, c: { params: Promise<{ token: string }> }) => Response | Promise<Response> }
  banco: () => import('../../../db/conexao').Banco
}

async function carregar(): Promise<Rotas> {
  vi.resetModules()
  const g = globalThis as Record<string, unknown>
  for (const k of ['__bancoApp', '__enviadorWhatsApp', '__agendaExterna', '__despachoEmAndamento', '__despachoRepetir']) delete g[k]
  const [mensagens, lembretes, falhas, reservar, horarios, reagendar, cancelar, conexao] = await Promise.all([
    import('./mensagens/route'),
    import('./lembretes/route'),
    import('./falhas/route'),
    import('../agendamentos/route'),
    import('../horarios/route'),
    import('../agendamentos/[token]/reagendar/route'),
    import('../agendamentos/[token]/cancelar/route'),
    import('../../../db/conexao'),
  ])
  return { mensagens, lembretes, falhas, reservar, horarios, reagendar, cancelar, banco: conexao.obterBanco } as unknown as Rotas
}

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'n8n-rotas-'))
  vi.stubEnv('DATABASE_PATH', join(pasta, 'app.db'))
  vi.stubEnv('N8N_CHAVE_APP', CHAVE)
  vi.stubEnv('APP_URL', 'http://app.teste')
  vi.stubEnv('N8N_WEBHOOK_URL', '')
  vi.stubEnv('WHATSAPP_MODO', 'simulado')
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  const g = globalThis as { __bancoApp?: { close(): void; open: boolean } }
  if (g.__bancoApp?.open) g.__bancoApp.close()
  rmSync(pasta, { recursive: true, force: true })
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const com = (chave: string | null = CHAVE): Record<string, string> => ({ 'content-type': 'application/json', ...(chave ? { 'x-chave-n8n': chave } : {}) })
const post = (corpo: unknown, chave: string | null = CHAVE) =>
  new Request('http://app.teste/x', { method: 'POST', headers: com(chave), body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) })
const get = (url: string, chave: string | null = CHAVE) => new Request(url, { headers: com(chave) })

/** Próximo dia útil (não domingo) a ≥ 7 dias, para a antecedência mínima e a agenda simulada não atrapalharem. */
function dataFutura(): string {
  const d = new Date(Date.now() + 7 * 24 * 3600_000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

async function reservarViaApi(rotas: Rotas, telefone = '+5511900000001', indice = 0): Promise<{ token: string; id: number }> {
  const data = dataFutura()
  const h = await rotas.horarios.GET(new NextRequest(`http://app.teste/api/horarios?profissional=ana-ribeiro&servico=escova&data=${data}`))
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[indice]
  if (!inicio) throw new Error('sem horário livre no dia de teste')
  const r = await rotas.reservar.POST(post({ profissionalId: 'ana-ribeiro', servicoId: 'escova', inicio, clienteNome: 'Cliente Teste', clienteTelefone: telefone }, null))
  expect(r.status).toBe(201)
  const { token } = (await r.json()) as { token: string }
  const linha = rotas.banco().prepare<[string], { id: number }>('SELECT id FROM agendamentos WHERE token = ?').get(token)
  if (!linha) throw new Error('agendamento não gravado')
  return { token, id: linha.id }
}

describe('autenticação por x-chave-n8n', () => {
  it('sem o cabeçalho ou com chave errada: 401 nas três rotas, e nada é gravado', async () => {
    const rotas = await carregar()
    for (const chave of [null, 'errada']) {
      expect((await rotas.mensagens.POST(post({ agendamentoId: 1, tipo: 'confirmacao' }, chave))).status).toBe(401)
      expect((await rotas.lembretes.GET(get('http://app.teste/api/n8n/lembretes?janela=2h', chave))).status).toBe(401)
      expect((await rotas.falhas.POST(post({ origem: 'n8n', mensagem: 'x' }, chave))).status).toBe(401)
    }
    expect(rotas.banco().prepare<[], { n: number }>('SELECT count(*) AS n FROM falhas').get()?.n).toBe(0)
  })
})

describe('POST /api/n8n/mensagens', () => {
  it('200 enviada; repetido (lembrete) 200 ja_enviada com o mesmo idExterno; 1 mensagem gravada', async () => {
    const rotas = await carregar()
    const { id } = await reservarViaApi(rotas)
    const a = await rotas.mensagens.POST(post({ agendamentoId: id, tipo: 'lembrete_24h' }))
    expect(a.status).toBe(200)
    const corpoA = (await a.json()) as { status: string; idExterno: string }
    expect(corpoA).toMatchObject({ status: 'enviada' })
    const b = await rotas.mensagens.POST(post({ agendamentoId: id, tipo: 'lembrete_24h' }))
    expect(b.status).toBe(200)
    expect(await b.json()).toEqual({ status: 'ja_enviada', idExterno: corpoA.idExterno })
    expect(rotas.banco().prepare<[], { n: number }>("SELECT count(*) AS n FROM mensagens WHERE tipo = 'lembrete_24h'").get()?.n).toBe(1)
  })

  it('telefone terminado em 0000: 502 { status: falhou, erro }, com registro em mensagens e em falhas', async () => {
    const rotas = await carregar()
    const { id } = await reservarViaApi(rotas, '+5511900000000')
    const r = await rotas.mensagens.POST(post({ agendamentoId: id, tipo: 'confirmacao' }))
    expect(r.status).toBe(502)
    expect(await r.json()).toMatchObject({ status: 'falhou', erro: expect.stringContaining('0000') as string })
    const banco = rotas.banco()
    expect(banco.prepare<[], { status: string }>('SELECT status FROM mensagens').get()?.status).toBe('falhou')
    expect(banco.prepare<[], { origem: string }>('SELECT origem FROM falhas').get()?.origem).toBe('whatsapp')
  })

  it('corpo inválido é 422; agendamento inexistente é 404; JSON quebrado é 422', async () => {
    const rotas = await carregar()
    expect((await rotas.mensagens.POST(post({ agendamentoId: 'x', tipo: 'nada' }))).status).toBe(422)
    expect((await rotas.mensagens.POST(post({ agendamentoId: 1.5, tipo: 'confirmacao' }))).status).toBe(422)
    expect((await rotas.mensagens.POST(post({ agendamentoId: 999, tipo: 'confirmacao' }))).status).toBe(404)
    expect((await rotas.mensagens.POST(post('{quebrado'))).status).toBe(422)
  })
})

describe('GET /api/n8n/lembretes e POST /api/n8n/falhas', () => {
  it('janela inválida é 422; janela 2h não traz reserva de 7 dias; lista vazia é []', async () => {
    const rotas = await carregar()
    await reservarViaApi(rotas)
    expect((await rotas.lembretes.GET(get('http://app.teste/api/n8n/lembretes?janela=3h'))).status).toBe(422)
    const r = await rotas.lembretes.GET(get('http://app.teste/api/n8n/lembretes?janela=2h'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual([])
  })

  it('janela traz o agendamento que começa dentro dela e some depois do envio', async () => {
    const rotas = await carregar()
    const { id } = await reservarViaApi(rotas)
    rotas.banco().prepare('UPDATE agendamentos SET inicio = ?, fim = ? WHERE id = ?').run(new Date(Date.now() + 3600_000).toISOString(), new Date(Date.now() + 7200_000).toISOString(), id)
    expect(await (await rotas.lembretes.GET(get('http://app.teste/api/n8n/lembretes?janela=2h'))).json()).toEqual([{ agendamentoId: id }])
    await rotas.mensagens.POST(post({ agendamentoId: id, tipo: 'lembrete_2h' }))
    expect(await (await rotas.lembretes.GET(get('http://app.teste/api/n8n/lembretes?janela=2h'))).json()).toEqual([])
  })

  it('falhas: 201 grava origem, fluxo, mensagem e detalhe; origem inválida e mensagem vazia são 422', async () => {
    const rotas = await carregar()
    const r = await rotas.falhas.POST(post({ origem: 'n8n', fluxo: 'Confirmação', mensagem: 'nó falhou', detalhe: { no: 'Enviar' } }))
    expect(r.status).toBe(201)
    const linha = rotas.banco().prepare<[], { origem: string; fluxo: string; mensagem: string; detalhe: string }>('SELECT * FROM falhas').get()
    expect(linha).toMatchObject({ origem: 'n8n', fluxo: 'Confirmação', mensagem: 'nó falhou' })
    expect(JSON.parse(linha?.detalhe ?? '{}')).toEqual({ no: 'Enviar' })
    expect((await rotas.falhas.POST(post({ origem: 'outra', mensagem: 'x' }))).status).toBe(422)
    expect((await rotas.falhas.POST(post({ origem: 'n8n', mensagem: '  ' }))).status).toBe(422)
  })
})

describe('ciclo completo, com o app chamado como o n8n o chamaria', () => {
  it('reserva → evento no webhook → n8n pede a mensagem → confirmação na caixa; cancelar → cancelamento', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', WEBHOOK)
    const rotas = await carregar()
    const webhooks: { url: string; corpo: { tipo: string; agendamentoId: number } }[] = []
    // O "n8n" simulado: cada webhook recebido vira o POST /api/n8n/mensagens que o fluxo faria.
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const corpo = JSON.parse(String(init.body)) as { tipo: string; agendamentoId: number }
      webhooks.push({ url, corpo })
      const tipo = url.endsWith('/agendamento-criado') ? 'confirmacao' : corpo.tipo === 'agendamento.reagendado' ? 'reagendamento' : 'cancelamento'
      return rotas.mensagens.POST(post({ agendamentoId: corpo.agendamentoId, tipo }))
    })

    const { token, id } = await reservarViaApi(rotas)
    const banco = rotas.banco()
    await vi.waitFor(() => expect(banco.prepare<[], { n: number }>("SELECT count(*) AS n FROM mensagens WHERE tipo = 'confirmacao' AND status = 'enviada'").get()?.n).toBe(1))
    await vi.waitFor(() => expect(banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM eventos_saida WHERE entregue_em IS NOT NULL').get()?.n).toBe(1))
    expect(webhooks[0]).toMatchObject({ url: `${WEBHOOK}/agendamento-criado`, corpo: { tipo: 'agendamento.criado', agendamentoId: id } })
    const texto = banco.prepare<[], { texto: string; modo: string }>('SELECT texto, modo FROM mensagens').get()
    expect(texto?.modo).toBe('simulado')
    expect(texto?.texto).toContain(`http://app.teste/reserva/${token}`)

    const c = await rotas.cancelar.POST(post({}, null), { params: Promise.resolve({ token }) })
    expect(c.status).toBe(200)
    await vi.waitFor(() => expect(banco.prepare<[], { n: number }>("SELECT count(*) AS n FROM mensagens WHERE tipo = 'cancelamento' AND status = 'enviada'").get()?.n).toBe(1))
    expect(webhooks.at(-1)?.url).toBe(`${WEBHOOK}/agendamento-alterado`)
  })

  it('n8n fora do ar: a reserva responde 201 do mesmo jeito, o evento fica pendente e a falha é registrada (origem app)', async () => {
    vi.stubEnv('N8N_WEBHOOK_URL', WEBHOOK)
    const rotas = await carregar()
    vi.stubGlobal('fetch', () => Promise.reject(new Error('ECONNREFUSED')))
    await reservarViaApi(rotas)
    const banco = rotas.banco()
    await vi.waitFor(() => expect(banco.prepare<[], { n: number }>("SELECT count(*) AS n FROM falhas WHERE origem = 'app'").get()?.n).toBe(1))
    expect(banco.prepare<[], { entregue_em: string | null; tentativas: number }>('SELECT entregue_em, tentativas FROM eventos_saida').get()).toEqual({ entregue_em: null, tentativas: 1 })
  })
})
