// Guarda do mensageiro (A6): nenhum nome de plataforma de mensagens no texto visível das telas do cliente.
// O texto visível é o `innerText` do corpo; `data-testid`, nomes de código, rotas e README não contam.
// A frente do painel (V3) estendeu esta guarda ao /painel (segundo teste).
import { expect, test } from '@playwright/test'
import { CHAVE_N8N_PADRAO } from '../src/lib/config'
import { mascararNome } from '../src/lib/privacidade'

const POR_PROJETO: Record<string, { profissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'diego-alves', servico: 'massagem-relaxante', dias: 50 },
  'desktop-1280': { profissional: 'carla-mendes', servico: 'limpeza-de-pele', dias: 51 },
}

function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

test('nenhuma tela do cliente cita "WhatsApp" no texto visível', async ({ page, request }, info) => {
  const alvo = POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)

  // Uma reserva de verdade, para abrir /reserva/<token>.
  const h = await request.get('/api/horarios', { params: { profissional: alvo.profissional, servico: alvo.servico, data: dataDaquiA(alvo.dias) } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[0]
  if (!inicio) throw new Error('faltam horários livres no dia de teste')
  const reserva = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.profissional, servicoId: alvo.servico, inicio, clienteNome: 'Cliente Visual', clienteTelefone: '+55 11 90000-0003' },
  })
  expect(reserva.status()).toBe(201)
  const { token } = (await reserva.json()) as { token: string }

  // Inclui as páginas de "não encontrado" do cliente, também voltadas ao público.
  const telas = ['/', `/agendar/${alvo.profissional}`, `/reserva/${token}`, '/agendar/inexistente', '/reserva/token-inexistente', '/rota-inexistente']
  for (const caminho of telas) {
    await page.goto(caminho)
    await expect(page.locator('main#principal')).toBeVisible()
    const textoVisivel = await page.evaluate(() => document.body.innerText)
    expect(textoVisivel.length, `${caminho} sem texto visível`).toBeGreaterThan(20)
    expect(textoVisivel.toLowerCase(), caminho).not.toContain('whatsapp')
  }
})

// Profissional e dia próprios por projeto (os dois projetos rodam em paralelo no mesmo banco), longe dos outros e2e.
const FALHA_POR_PROJETO: Record<string, { profissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'ana-ribeiro', servico: 'escova', dias: 25 },
  'desktop-1280': { profissional: 'carla-mendes', servico: 'limpeza-de-pele', dias: 26 },
}

test('o painel não cita "WhatsApp" no texto visível e mostra o canal da falha como "Mensageiro"', async ({ page, request }, info) => {
  const alvo = FALHA_POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)
  // Uma falha de verdade: telefone terminado em 0000 é recusado pelo mensageiro simulado e registra a falha (origem gravada: "whatsapp").
  const h = await request.get('/api/horarios', { params: { profissional: alvo.profissional, servico: alvo.servico, data: dataDaquiA(alvo.dias) } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[0]
  if (!inicio) throw new Error('faltam horários livres no dia de teste')
  const reserva = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.profissional, servicoId: alvo.servico, inicio, clienteNome: 'Cliente Falha', clienteTelefone: '+5511900000000' },
  })
  expect(reserva.status()).toBe(201)

  // O id vem do próprio painel (a API não o devolve); sem n8n no e2e, o app é chamado como o n8n o chamaria.
  await page.goto(`/painel?data=${dataDaquiA(alvo.dias)}`)
  const item = page.getByTestId('painel-agendamento').filter({ hasText: mascararNome('Cliente Falha') })
  await expect(item).toHaveCount(1)
  const id = Number(await item.getAttribute('data-agendamento-id'))
  const recusada = await request.post('/api/n8n/mensagens', { headers: { 'x-chave-n8n': CHAVE_N8N_PADRAO }, data: { agendamentoId: id, tipo: 'confirmacao' } })
  expect(recusada.status()).toBe(502)

  await page.goto('/painel')
  await expect(page.getByRole('heading', { level: 1, name: 'Painel de demonstração' })).toBeVisible()
  await expect(page.getByTestId('falhas')).toContainText('Mensageiro')
  await expect(page.getByTestId('caixa-whatsapp')).toBeVisible() // o data-testid segue como está
  const textoVisivel = await page.evaluate(() => document.body.innerText)
  expect(textoVisivel.length).toBeGreaterThan(20)
  expect(textoVisivel.toLowerCase()).not.toContain('whatsapp')
})
