// Modo demonstração (DEMO_SOMENTE_LEITURA): toda rota de escrita devolve 403 antes de tocar o banco;
// leitura continua funcionando. As rotas de escrita são descobertas pelo sistema de arquivos, então uma rota
// nova sem a guarda reprova aqui (guarda contra esquecer o bloqueio).
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const RAIZ = fileURLToPath(new URL('.', import.meta.url))
const METODOS_DE_ESCRITA = ['POST', 'PUT', 'PATCH', 'DELETE'] as const

interface RotaDeEscrita {
  arquivo: string
  metodo: (typeof METODOS_DE_ESCRITA)[number]
}

function rotasDeEscrita(): RotaDeEscrita[] {
  const rotas: RotaDeEscrita[] = []
  for (const entrada of readdirSync(RAIZ, { recursive: true, encoding: 'utf8' })) {
    if (!entrada.endsWith('route.ts')) continue
    const arquivo = join(RAIZ, entrada)
    const fonte = readFileSync(arquivo, 'utf8')
    for (const metodo of METODOS_DE_ESCRITA) {
      if (new RegExp(`export\\s+(async\\s+)?function\\s+${metodo}\\b`).test(fonte)) rotas.push({ arquivo, metodo })
    }
  }
  return rotas
}

type Handler = (r: Request, c: { params: Promise<{ token: string }> }) => Response | Promise<Response>

let pasta = ''
let caminhoBanco = ''

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'demo-rotas-'))
  caminhoBanco = join(pasta, 'app.db')
  vi.stubEnv('DATABASE_PATH', caminhoBanco)
  vi.stubEnv('APP_URL', 'http://app.teste')
  vi.stubEnv('N8N_WEBHOOK_URL', '')
  vi.stubEnv('N8N_CHAVE_APP', 'chave-de-teste-do-n8n')
  vi.resetModules()
  const g = globalThis as Record<string, unknown>
  for (const k of ['__bancoApp', '__enviadorWhatsApp', '__agendaExterna', '__despachoEmAndamento', '__despachoRepetir']) delete g[k]
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  const g = globalThis as { __bancoApp?: { close(): void; open: boolean } }
  if (g.__bancoApp?.open) g.__bancoApp.close()
  rmSync(pasta, { recursive: true, force: true })
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

async function chamar({ arquivo, metodo }: RotaDeEscrita): Promise<Response> {
  const modulo = (await import(/* @vite-ignore */ arquivo)) as Record<string, Handler>
  const handler = modulo[metodo]
  if (!handler) throw new Error(`${arquivo} não exporta ${metodo}`)
  const pedido = new Request('http://app.teste/x', {
    method: metodo,
    headers: { 'content-type': 'application/json', 'x-chave-n8n': 'chave-de-teste-do-n8n' },
    body: JSON.stringify({}),
  })
  return handler(pedido, { params: Promise.resolve({ token: 'qualquer-token' }) })
}

describe('rotas de escrita', () => {
  it('a descoberta encontra as 5 rotas de escrita conhecidas', () => {
    const nomes = rotasDeEscrita().map((r) => `${r.metodo} ${relative(RAIZ, r.arquivo)}`)
    expect(nomes.sort()).toEqual(
      [
        'POST agendamentos/[token]/cancelar/route.ts',
        'POST agendamentos/[token]/reagendar/route.ts',
        'POST agendamentos/route.ts',
        'POST n8n/falhas/route.ts',
        'POST n8n/mensagens/route.ts',
      ].sort(),
    )
  })

  it('no modo demonstração, cada uma devolve 403 demo_somente_leitura sem tocar o banco', async () => {
    vi.stubEnv('DEMO_SOMENTE_LEITURA', '1')
    for (const rota of rotasDeEscrita()) {
      const r = await chamar(rota)
      const rotulo = `${rota.metodo} ${relative(RAIZ, rota.arquivo)}`
      expect(r.status, rotulo).toBe(403)
      expect(await r.json(), rotulo).toEqual({
        erro: { codigo: 'demo_somente_leitura', mensagem: 'Demonstração somente leitura: rode localmente para reservar.' },
      })
    }
    expect(existsSync(caminhoBanco)).toBe(false)
  })

  it('fora do modo demonstração, nenhuma devolve o 403 da demonstração', async () => {
    for (const rota of rotasDeEscrita()) {
      const r = await chamar(rota)
      const corpo = (await r.json()) as { erro?: unknown }
      expect(typeof corpo.erro === 'object' && corpo.erro !== null && 'codigo' in corpo.erro, `${rota.metodo} ${relative(RAIZ, rota.arquivo)}`).toBe(false)
    }
  })
})

describe('rotas de leitura no modo demonstração', () => {
  beforeEach(() => vi.stubEnv('DEMO_SOMENTE_LEITURA', '1'))

  it('profissionais, horários livres e lembretes continuam respondendo 200', async () => {
    const profissionais = await import('./profissionais/route')
    const horarios = await import('./horarios/route')
    const lembretes = await import('./n8n/lembretes/route')

    expect((await profissionais.GET()).status).toBe(200)

    const d = new Date(Date.now() + 3 * 24 * 3600_000)
    if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
    const data = d.toISOString().slice(0, 10)
    const h = await horarios.GET(new NextRequest(`http://app.teste/api/horarios?profissional=ana-ribeiro&servico=escova&data=${data}`))
    expect(h.status).toBe(200)
    expect(((await h.json()) as { horarios: string[] }).horarios.length).toBeGreaterThan(0)

    const l = await lembretes.GET(new Request('http://app.teste/api/n8n/lembretes?janela=2h', { headers: { 'x-chave-n8n': 'chave-de-teste-do-n8n' } }))
    expect(l.status).toBe(200)
  })

  it('a reserva de demonstração aparece em GET /api/agendamentos/[token]', async () => {
    const detalhe = await import('./agendamentos/[token]/route')
    const { TOKEN_RESERVA_DEMO } = await import('../../db/seed-demo')
    const r = await detalhe.GET(new Request('http://app.teste/x'), { params: Promise.resolve({ token: TOKEN_RESERVA_DEMO }) })
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ token: TOKEN_RESERVA_DEMO, status: 'confirmado', profissionalId: 'ana-ribeiro' })
  })
})

describe('banco da demonstração (partida a frio)', () => {
  it('cria e semeia no primeiro acesso, e recria um arquivo antigo em vez de reaproveitá-lo', async () => {
    vi.stubEnv('DEMO_SOMENTE_LEITURA', '1')
    const { abrirArquivo } = await import('../../db/arquivo')
    const antigo = abrirArquivo(caminhoBanco)
    antigo.exec('CREATE TABLE sobra_de_outra_instancia (x INTEGER)')
    antigo.close()

    const { obterBanco } = await import('../../db/conexao')
    const banco = obterBanco()
    const conta = (sql: string) => banco.prepare<[], { n: number }>(sql).get()?.n
    expect(conta('SELECT count(*) AS n FROM agendamentos')).toBe(5)
    expect(conta("SELECT count(*) AS n FROM mensagens WHERE status = 'falhou'")).toBe(1)
    expect(conta("SELECT count(*) AS n FROM sqlite_master WHERE name = 'sobra_de_outra_instancia'")).toBe(0)
    expect(obterBanco()).toBe(banco) // as chamadas seguintes reaproveitam a conexão
  })

  it('fora da demonstração o banco novo só traz o catálogo, sem agendamentos', async () => {
    const { obterBanco } = await import('../../db/conexao')
    const banco = obterBanco()
    expect(banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM agendamentos').get()?.n).toBe(0)
    expect(banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM profissionais').get()?.n).toBe(4)
  })
})
