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
