import { expect, test, type APIRequestContext } from '@playwright/test'

// Cada projeto (360 px e 1280 px) roda em paralelo no mesmo servidor e no mesmo banco: cada um usa
// um profissional e uma data própria para não disputar horário com o outro.
const POR_PROJETO: Record<string, { profissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'bruno-costa', servico: 'barba', dias: 14 },
  'desktop-1280': { profissional: 'diego-alves', servico: 'massagem-esportiva', dias: 15 },
}

/** AAAA-MM-DD daqui a `dias` dias, pulando domingo (os profissionais do seed não atendem). */
function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

async function horarios(request: APIRequestContext, profissional: string, servico: string, data: string): Promise<string[]> {
  const r = await request.get('/api/horarios', { params: { profissional, servico, data } })
  expect(r.status()).toBe(200)
  const corpo = (await r.json()) as { data: string; horarios: string[] }
  expect(corpo.data).toBe(data)
  return corpo.horarios
}

test('API pública: consultar, reservar, conflito, reagendar e cancelar', async ({ request }, info) => {
  const alvo = POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)
  const data = dataDaquiA(alvo.dias)

  const profissionais = await request.get('/api/profissionais')
  expect(profissionais.status()).toBe(200)
  const lista = (await profissionais.json()) as { id: string; servicos: { id: string }[] }[]
  expect(lista).toHaveLength(4)
  expect(lista.find((p) => p.id === alvo.profissional)?.servicos.map((s) => s.id)).toContain(alvo.servico)

  const livres = await horarios(request, alvo.profissional, alvo.servico, data)
  expect(livres.length).toBeGreaterThan(2)
  const [primeiro, segundo] = livres
  if (!primeiro || !segundo) throw new Error('faltam horários livres no dia de teste')

  const pedido = {
    profissionalId: alvo.profissional,
    servicoId: alvo.servico,
    inicio: primeiro,
    clienteNome: 'Cliente Teste',
    clienteTelefone: '+5511900000001',
  }
  const criado = await request.post('/api/agendamentos', { data: pedido })
  expect(criado.status()).toBe(201)
  const { token } = (await criado.json()) as { token: string }
  expect(token.length).toBeGreaterThanOrEqual(32)

  // O horário reservado some da lista e uma segunda reserva no mesmo horário é conflito.
  expect(await horarios(request, alvo.profissional, alvo.servico, data)).not.toContain(primeiro)
  const repetido = await request.post('/api/agendamentos', { data: { ...pedido, clienteTelefone: '+5511900000002' } })
  expect(repetido.status()).toBe(409)

  const invalido = await request.post('/api/agendamentos', { data: { ...pedido, clienteTelefone: '123' } })
  expect(invalido.status()).toBe(422)
  expect(((await invalido.json()) as { erros: Record<string, string> }).erros).toHaveProperty('clienteTelefone')

  const detalhe = await request.get(`/api/agendamentos/${token}`)
  expect(detalhe.status()).toBe(200)
  expect(await detalhe.json()).toMatchObject({ token, inicio: primeiro, status: 'confirmado' })

  const reagendado = await request.post(`/api/agendamentos/${token}/reagendar`, { data: { inicio: segundo } })
  expect(reagendado.status()).toBe(200)
  expect(await reagendado.json()).toMatchObject({ inicio: segundo })

  const cancelado = await request.post(`/api/agendamentos/${token}/cancelar`)
  expect(cancelado.status()).toBe(200)
  expect(await cancelado.json()).toMatchObject({ status: 'cancelado', jaCancelado: false })
  const denovo = await request.post(`/api/agendamentos/${token}/cancelar`)
  expect(denovo.status()).toBe(200)
  expect(await denovo.json()).toMatchObject({ status: 'cancelado', jaCancelado: true })

  expect(await horarios(request, alvo.profissional, alvo.servico, data)).toContain(primeiro)
  expect((await request.get('/api/agendamentos/token-que-nao-existe')).status()).toBe(404)
})

test('API de horários valida os parâmetros', async ({ request }) => {
  const r = await request.get('/api/horarios', { params: { profissional: 'ana-ribeiro', servico: 'escova', data: '10/12/2026' } })
  expect(r.status()).toBe(422)
  expect(((await r.json()) as { erros: Record<string, string> }).erros).toHaveProperty('data')
})
