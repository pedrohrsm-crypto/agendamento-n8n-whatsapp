import { describe, expect, it } from 'vitest'
import { CHAVE_N8N_PADRAO, lerConfig } from './config'

const CHAVE_PROPRIA = { N8N_CHAVE_APP: 'chave-propria-de-teste' }
const AVISO_CHAVE_PADRAO = 'N8N_CHAVE_APP usa a chave padrão de demonstração'

describe('lerConfig', () => {
  it('sem nenhuma variável usa os padrões simulados', () => {
    const c = lerConfig({})
    expect(c.caminhoBanco).toBe('data/app.db')
    expect(c.urlApp).toBe('http://localhost:3000')
    expect(c.agendaExterna).toEqual({ modo: 'simulado', token: null })
    expect(c.whatsapp).toEqual({ modo: 'simulado', token: null, idNumeroTelefone: null })
    expect(c.n8n).toEqual({ urlWebhook: null, chaveApp: CHAVE_N8N_PADRAO })
    expect(c.avisos).toHaveLength(1)
    expect(c.avisos[0]).toContain(AVISO_CHAVE_PADRAO)
  })

  it('trata valor vazio do .env.example como ausente', () => {
    const c = lerConfig({ GOOGLE_AGENDA_MODO: 'simulado', GOOGLE_AGENDA_TOKEN: '', N8N_WEBHOOK_URL: '', N8N_CHAVE_APP: ' ' })
    expect(c.agendaExterna.modo).toBe('simulado')
    expect(c.n8n.urlWebhook).toBeNull()
    expect(c.n8n.chaveApp).toBe(CHAVE_N8N_PADRAO)
    expect(c.avisos).toEqual([expect.stringContaining(AVISO_CHAVE_PADRAO)])
  })

  it('modo real sem chave cai no simulado e avisa, sem vazar valor', () => {
    const c = lerConfig({ ...CHAVE_PROPRIA, WHATSAPP_MODO: 'real', WHATSAPP_TOKEN: 'segredo-x' })
    expect(c.whatsapp.modo).toBe('simulado')
    expect(c.whatsapp.token).toBeNull()
    expect(c.avisos).toHaveLength(1)
    expect(c.avisos[0]).toContain('WHATSAPP_PHONE_NUMBER_ID')
    expect(c.avisos.join(' ')).not.toContain('segredo-x')
  })

  it('modo real com as chaves exigidas é respeitado', () => {
    const c = lerConfig({
      ...CHAVE_PROPRIA,
      GOOGLE_AGENDA_MODO: 'real',
      GOOGLE_AGENDA_TOKEN: 'a',
      WHATSAPP_MODO: 'REAL',
      WHATSAPP_TOKEN: 'b',
      WHATSAPP_PHONE_NUMBER_ID: 'c',
    })
    expect(c.agendaExterna).toEqual({ modo: 'real', token: 'a' })
    expect(c.whatsapp).toEqual({ modo: 'real', token: 'b', idNumeroTelefone: 'c' })
    expect(c.avisos).toEqual([])
  })

  it('modo desconhecido cai no simulado e avisa', () => {
    const c = lerConfig({ ...CHAVE_PROPRIA, GOOGLE_AGENDA_MODO: 'talvez' })
    expect(c.agendaExterna.modo).toBe('simulado')
    expect(c.avisos[0]).toContain('GOOGLE_AGENDA_MODO')
  })

  it('chave própria do n8n não gera aviso e nunca vaza o valor', () => {
    const c = lerConfig(CHAVE_PROPRIA)
    expect(c.n8n.chaveApp).toBe('chave-propria-de-teste')
    expect(c.avisos).toEqual([])
  })

  it('chave padrão de demonstração gera aviso, sem repetir a chave', () => {
    const c = lerConfig({ N8N_CHAVE_APP: CHAVE_N8N_PADRAO })
    expect(c.avisos).toHaveLength(1)
    expect(c.avisos[0]).toContain(AVISO_CHAVE_PADRAO)
    expect(c.avisos.join(' ')).not.toContain(CHAVE_N8N_PADRAO)
  })

  it('remove a barra final das URLs', () => {
    const c = lerConfig({ APP_URL: 'http://app:3000/', N8N_WEBHOOK_URL: 'http://n8n:5678/webhook/' })
    expect(c.urlApp).toBe('http://app:3000')
    expect(c.n8n.urlWebhook).toBe('http://n8n:5678/webhook')
  })
})

describe('lerConfig: demonstração pública', () => {
  it('sem DEMO_SOMENTE_LEITURA nada muda: banco em data/app.db e demo desligada', () => {
    const c = lerConfig({})
    expect(c.demo.somenteLeitura).toBe(false)
    expect(c.caminhoBanco).toBe('data/app.db')
  })

  it('aceita 1, true e sim; qualquer outro valor deixa a demonstração desligada', () => {
    for (const valor of ['1', 'true', 'TRUE', 'sim']) expect(lerConfig({ DEMO_SOMENTE_LEITURA: valor }).demo.somenteLeitura, valor).toBe(true)
    for (const valor of ['0', 'false', '', 'talvez']) expect(lerConfig({ DEMO_SOMENTE_LEITURA: valor }).demo.somenteLeitura, valor).toBe(false)
  })

  it('com VERCEL=1 o modo somente leitura liga sozinho, mesmo sem DEMO_SOMENTE_LEITURA', () => {
    expect(lerConfig({ VERCEL: '1' }).demo.somenteLeitura).toBe(true)
    expect(lerConfig({ VERCEL: '1', DEMO_SOMENTE_LEITURA: '0' }).demo.somenteLeitura).toBe(true)
    expect(lerConfig({ VERCEL: '0' }).demo.somenteLeitura).toBe(false)
  })

  it('demonstração ou VERCEL põem o banco em /tmp/app.db; DATABASE_PATH explícito vence', () => {
    expect(lerConfig({ DEMO_SOMENTE_LEITURA: '1' }).caminhoBanco).toBe('/tmp/app.db')
    expect(lerConfig({ VERCEL: '1' }).caminhoBanco).toBe('/tmp/app.db')
    expect(lerConfig({ VERCEL: '1', DEMO_SOMENTE_LEITURA: '1', DATABASE_PATH: 'data/e2e-demo.db' }).caminhoBanco).toBe('data/e2e-demo.db')
  })

  it('na demonstração, WhatsApp e agenda ficam simulados e o n8n desligado, mesmo pedindo real, e avisa', () => {
    const c = lerConfig({
      ...CHAVE_PROPRIA,
      DEMO_SOMENTE_LEITURA: '1',
      WHATSAPP_MODO: 'real',
      WHATSAPP_TOKEN: 'segredo-w',
      WHATSAPP_PHONE_NUMBER_ID: '123',
      GOOGLE_AGENDA_MODO: 'real',
      GOOGLE_AGENDA_TOKEN: 'segredo-g',
      N8N_WEBHOOK_URL: 'http://n8n:5678/webhook',
    })
    expect(c.whatsapp).toEqual({ modo: 'simulado', token: null, idNumeroTelefone: null })
    expect(c.agendaExterna).toEqual({ modo: 'simulado', token: null })
    expect(c.n8n.urlWebhook).toBeNull()
    expect(c.avisos).toEqual([expect.stringContaining('Modo demonstração ligado')])
    expect(JSON.stringify(c.avisos)).not.toContain('segredo')
  })
})
