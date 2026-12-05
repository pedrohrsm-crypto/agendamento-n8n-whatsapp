import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Valida pela estrutura os fluxos do n8n e o docker-compose (contrato: docs/ARQUITETURA.md §6 e §7).

interface No {
  name: string
  type: string
  parameters: Record<string, unknown>
  credentials?: unknown
  onError?: string
  continueOnFail?: boolean
}
interface Fluxo {
  id: string
  name: string
  nodes: No[]
  connections: Record<string, { main: Array<Array<{ node: string }>> }>
  settings: { errorWorkflow?: string }
}

const pasta = join(__dirname, 'fluxos')
const arquivos = ['confirmacao', 'lembretes', 'reagendamento-cancelamento', 'registro-falhas']
const textos = Object.fromEntries(arquivos.map((a) => [a, readFileSync(join(pasta, `${a}.json`), 'utf8')]))
const fluxos = Object.fromEntries(arquivos.map((a) => [a, JSON.parse(textos[a] as string) as Fluxo])) as Record<
  string,
  Fluxo
>
const todosNos = Object.values(fluxos).flatMap((f) => f.nodes)
const http = todosNos.filter((n) => n.type === 'n8n-nodes-base.httpRequest')
const noDoTipo = (f: Fluxo, tipo: string) => f.nodes.filter((n) => n.type === tipo)

describe('fluxos do n8n', () => {
  it('a pasta tem exatamente os 4 fluxos esperados', () => {
    expect(readdirSync(pasta).filter((a) => a.endsWith('.json')).sort()).toEqual(
      arquivos.map((a) => `${a}.json`).sort(),
    )
  })

  it('o id de cada fluxo é o nome do arquivo (o errorWorkflow depende disso)', () => {
    for (const a of arquivos) expect(fluxos[a]?.id).toBe(a)
  })

  it('confirmação: webhook POST em agendamento-criado → mensagem do tipo confirmacao', () => {
    const f = fluxos.confirmacao as Fluxo
    const [webhook] = noDoTipo(f, 'n8n-nodes-base.webhook')
    expect(webhook?.parameters).toMatchObject({ httpMethod: 'POST', path: 'agendamento-criado' })
    const [envio] = noDoTipo(f, 'n8n-nodes-base.httpRequest')
    expect(String(envio?.parameters.jsonBody)).toContain("tipo: 'confirmacao'")
    expect(f.connections[webhook?.name ?? '']?.main[0]?.[0]?.node).toBe(envio?.name)
  })

  it('reagendamento/cancelamento: webhook em agendamento-alterado, Switch pelo tipo, duas mensagens', () => {
    const f = fluxos['reagendamento-cancelamento'] as Fluxo
    const [webhook] = noDoTipo(f, 'n8n-nodes-base.webhook')
    expect(webhook?.parameters).toMatchObject({ httpMethod: 'POST', path: 'agendamento-alterado' })
    const [troca] = noDoTipo(f, 'n8n-nodes-base.switch')
    const regras = JSON.stringify(troca?.parameters)
    expect(regras).toContain('agendamento.reagendado')
    expect(regras).toContain('agendamento.cancelado')
    const corpos = noDoTipo(f, 'n8n-nodes-base.httpRequest').map((n) => String(n.parameters.jsonBody))
    expect(corpos.some((c) => c.includes("tipo: 'reagendamento'"))).toBe(true)
    expect(corpos.some((c) => c.includes("tipo: 'cancelamento'"))).toBe(true)
    expect(f.connections[troca?.name ?? '']?.main).toHaveLength(2)
  })

  it('lembretes: agenda de 15 minutos, janelas 24h e 2h, mensagens lembrete_24h e lembrete_2h', () => {
    const f = fluxos.lembretes as Fluxo
    const [agenda] = noDoTipo(f, 'n8n-nodes-base.scheduleTrigger')
    expect(JSON.stringify(agenda?.parameters)).toContain('"minutesInterval":15')
    const janelas = noDoTipo(f, 'n8n-nodes-base.httpRequest')
      .filter((n) => n.parameters.method === 'GET')
      .map((n) => JSON.stringify(n.parameters.queryParameters))
    expect(janelas.some((j) => j.includes('"24h"'))).toBe(true)
    expect(janelas.some((j) => j.includes('"2h"'))).toBe(true)
    const corpos = noDoTipo(f, 'n8n-nodes-base.httpRequest').map((n) => String(n.parameters.jsonBody))
    expect(corpos.some((c) => c.includes("tipo: 'lembrete_24h'"))).toBe(true)
    expect(corpos.some((c) => c.includes("tipo: 'lembrete_2h'"))).toBe(true)
  })

  it('registro de falhas: Error Trigger → POST /api/n8n/falhas com origem n8n, fluxo, mensagem e nó', () => {
    const f = fluxos['registro-falhas'] as Fluxo
    expect(noDoTipo(f, 'n8n-nodes-base.errorTrigger')).toHaveLength(1)
    const [envio] = noDoTipo(f, 'n8n-nodes-base.httpRequest')
    expect(envio?.parameters.url).toBe('={{$env.APP_URL}}/api/n8n/falhas')
    const corpo = String(envio?.parameters.jsonBody)
    for (const parte of ["origem: 'n8n'", 'workflow.name', 'lastNodeExecuted']) {
      expect(corpo).toContain(parte)
    }
    // A mensagem tem fallback (erro de execução ou de gatilho) e o detalhe repete o mesmo erro.
    expect(corpo).toMatch(/mensagem: \$json\.execution\?\.error\?\.message \?\? \$json\.trigger\?\.error\?\.message/)
    expect(corpo).toMatch(/erro: \$json\.execution\?\.error\?\.message \?\? \$json\.trigger\?\.error\?\.message/)
    expect(corpo).not.toMatch(/\$json\.execution\.error/)
  })

  it('os três fluxos principais têm errorWorkflow = registro-falhas; ele mesmo não tem', () => {
    for (const a of ['confirmacao', 'lembretes', 'reagendamento-cancelamento']) {
      expect(fluxos[a]?.settings.errorWorkflow).toBe(fluxos['registro-falhas']?.id)
    }
    expect(fluxos['registro-falhas']?.settings.errorWorkflow).toBeUndefined()
  })

  it('toda chamada ao app usa $env para URL e chave, só rotas do contrato, e não engole erro', () => {
    const rotas = ['/api/n8n/mensagens', '/api/n8n/lembretes', '/api/n8n/falhas']
    expect(http.length).toBeGreaterThan(0)
    for (const n of http) {
      expect(rotas.some((r) => n.parameters.url === `={{$env.APP_URL}}${r}`)).toBe(true)
      expect(JSON.stringify(n.parameters.headerParameters)).toContain('"x-chave-n8n"')
      expect(JSON.stringify(n.parameters.headerParameters)).toContain('={{$env.N8N_CHAVE_APP}}')
      expect(n.onError ?? 'stopWorkflow').toBe('stopWorkflow')
      expect(n.continueOnFail).toBeUndefined()
    }
  })

  it('nenhum fluxo tem credencial embutida, segredo ou URL fixa', () => {
    for (const n of todosNos) expect(n.credentials).toBeUndefined()
    for (const t of Object.values(textos)) {
      expect(t).not.toMatch(/"credentials"/)
      expect(t).not.toMatch(/Bearer\s/i)
      expect(t).not.toMatch(/https?:\/\//)
      expect(t).not.toMatch(/\+\d{10,}/)
    }
  })

  it('as conexões só apontam para nós que existem', () => {
    for (const f of Object.values(fluxos)) {
      const nomes = new Set(f.nodes.map((n) => n.name))
      for (const [origem, saidas] of Object.entries(f.connections)) {
        expect(nomes.has(origem)).toBe(true)
        for (const destino of saidas.main.flat()) expect(nomes.has(destino.node)).toBe(true)
      }
    }
  })
})

describe('docker-compose.yml e importação', () => {
  const compose = readFileSync(join(__dirname, '..', 'docker-compose.yml'), 'utf8')
  const importar = readFileSync(join(__dirname, 'importar.sh'), 'utf8')

  it('n8n com versão exata fixada (nunca latest), porta 5678 e fluxos montados', () => {
    expect(compose).toMatch(/image:\s*n8nio\/n8n:\d+\.\d+\.\d+\s*$/m)
    expect(compose).not.toMatch(/:latest/)
    expect(compose).toContain('"5678:5678"')
    expect(compose).toContain('./n8n/fluxos:/fluxos:ro')
  })

  it('app com banco em volume, healthcheck e n8n só sobe com o app saudável', () => {
    expect(compose).toContain('app-dados:/app/data')
    expect(compose).toMatch(/healthcheck:/)
    expect(compose).toMatch(/condition:\s*service_healthy/)
    expect(compose).toContain('N8N_WEBHOOK_URL: http://n8n:5678/webhook')
  })

  it('variáveis dos fluxos chegam ao n8n e o padrão é o modo simulado', () => {
    expect(compose).toContain('APP_URL: http://app:3000')
    expect(compose).toMatch(/N8N_CHAVE_APP: \$\{N8N_CHAVE_APP:-/)
    expect(compose).toContain('N8N_BLOCK_ENV_ACCESS_IN_NODE: "false"')
    expect(compose).toContain('WHATSAPP_MODO: ${WHATSAPP_MODO:-simulado}')
    expect(compose).toContain('GOOGLE_AGENDA_MODO: ${GOOGLE_AGENDA_MODO:-simulado}')
    expect(compose).not.toMatch(/^\s*WHATSAPP_TOKEN:\s*[^$\s]/m)
  })

  it('o script importa, ativa só os 3 principais (nunca o registro-falhas) e só então sobe o n8n', () => {
    const i = importar.indexOf('import:workflow')
    const a = importar.indexOf('update:workflow --id=')
    expect(importar).not.toContain('--all')
    expect(importar).toMatch(/for id in confirmacao lembretes reagendamento-cancelamento/)
    expect(importar).not.toMatch(/for id in[^\n]*registro-falhas/)
    const s = importar.indexOf('exec n8n start')
    expect(i).toBeGreaterThanOrEqual(0)
    expect(a).toBeGreaterThan(i)
    expect(s).toBeGreaterThan(a)
  })
})
